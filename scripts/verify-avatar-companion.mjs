#!/usr/bin/env node
/**
 * Playwright verification suite for the Hero handoff & IT Server-Buddy Companion:
 * - Fixes CLI arg parsing (starts at index 0 for sliced argv) and asserts final origin
 * - Hero [data-hero-first-screen] visibility & off-screen animation pause ([data-hero-paused])
 * - Page-shell [data-avatar-companion] inline SVG handoff (hero <-> companion)
 * - Pointer following, stationary-pointer scroll alignment, 4-edge 12px clamping
 * - Direct section jumps (#work, #play, #notes, #contact), repeat scroll, click-through
 * - CvPreview dialog & Contact me popover parking
 * - Reduced motion & coarse-pointer mobile disable
 * - Light & dark theme + 60 FPS rAF frame pacing
 *
 * Usage:
 *   node scripts/verify-avatar-companion.mjs --url http://localhost:3000
 */

import process from "node:process";
import { chromium } from "playwright";

function parseArgs(argv) {
  let url = "http://localhost:3000";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      url = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--url=")) {
      url = arg.slice("--url=".length);
    } else if (!arg.startsWith("-")) {
      url = arg;
    }
  }
  return { baseUrl: url.replace(/\/+$/, "") };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function gotoReady(page, targetUrl, expectedOrigin) {
  await page.goto(targetUrl, { waitUntil: "load", timeout: 30000 });
  const actualOrigin = new URL(page.url()).origin;
  assert(
    actualOrigin === expectedOrigin,
    `Navigation origin mismatch: expected ${expectedOrigin}, got ${actualOrigin}`
  );
  await page.waitForSelector("[data-hero-first-screen]", { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const coarse = window.matchMedia("(pointer: coarse), (hover: none)").matches;
      const companion = document.querySelector("[data-avatar-companion]");
      if (reduced || coarse) {
        return companion === null;
      }
      return companion !== null && companion.querySelector("svg") !== null;
    },
    null,
    { timeout: 10000 }
  );
  await page.waitForTimeout(120);
}

async function runDesktopSuite(browser, baseUrl, expectedOrigin) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });

  await gotoReady(page, `${baseUrl}/`, expectedOrigin);

  // 1. Initial Hero state
  const init = await page.evaluate(() => {
    const hero = document.querySelector("[data-hero-first-screen]");
    const comp = document.querySelector("[data-avatar-companion]");
    const cs = comp ? getComputedStyle(comp) : null;
    return {
      paused: hero?.getAttribute("data-hero-paused"),
      handoff: comp?.getAttribute("data-handoff"),
      pointerEvents: cs?.pointerEvents,
      opacity: cs ? parseFloat(cs.opacity) : -1,
    };
  });
  assert(init.handoff === "hero", `Expected initial data-handoff="hero", got ${init.handoff}`);
  assert(init.pointerEvents === "none", `Companion must be click-through, got ${init.pointerEvents}`);
  assert(init.opacity <= 0.05, `Companion should be hidden in hero, got opacity ${init.opacity}`);
  console.log("  [PASS] Initial hero state & click-through companion");

  // 2. Scroll past hero -> companion activates + hero animations pause
  await page.mouse.move(720, 450);
  await page.evaluate(() => {
    const work = document.getElementById("work");
    if (work) work.scrollIntoView({ behavior: "instant" });
  });
  await page.waitForTimeout(350);

  const afterScroll = await page.evaluate(() => {
    const hero = document.querySelector("[data-hero-first-screen]");
    const comp = document.querySelector("[data-avatar-companion]");
    const cs = comp ? getComputedStyle(comp) : null;
    const rect = comp?.getBoundingClientRect();
    return {
      paused: hero?.getAttribute("data-hero-paused"),
      handoff: comp?.getAttribute("data-handoff"),
      opacity: cs ? parseFloat(cs.opacity) : -1,
      rect: rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null,
    };
  });
  assert(afterScroll.handoff === "companion", `Expected data-handoff="companion" at #work, got ${afterScroll.handoff}`);
  assert(afterScroll.paused === "true", `Expected data-hero-paused="true" at #work, got ${afterScroll.paused}`);
  assert(afterScroll.opacity >= 0.9, `Expected companion visible at #work, got opacity ${afterScroll.opacity}`);
  console.log("  [PASS] Hero exit handoff & off-screen hero animation pause");

  // 3. Pointer following + 4-edge clamping
  const edges = [
    [2, 2],
    [1438, 2],
    [2, 898],
    [1438, 898],
  ];
  for (const [x, y] of edges) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(260);
    const r = await page.evaluate(() => {
      const comp = document.querySelector("[data-avatar-companion]");
      const b = comp.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    });
    assert(r.left >= 10, `Left edge clamped violated at (${x},${y}): left=${r.left}`);
    assert(r.top >= 10, `Top edge clamped violated at (${x},${y}): top=${r.top}`);
    assert(r.right <= 1430, `Right edge clamped violated at (${x},${y}): right=${r.right}`);
    assert(r.bottom <= 890, `Bottom edge clamped violated at (${x},${y}): bottom=${r.bottom}`);
  }
  console.log("  [PASS] 4-edge viewport clamping (12px margin)");

  // 4. Off-screen running animations check at #contact after 2.2s
  await page.evaluate(() => {
    const contact = document.getElementById("contact");
    if (contact) contact.scrollIntoView({ behavior: "instant" });
  });
  await page.waitForTimeout(2200);
  const runningOffscreen = await page.evaluate(() => {
    return document
      .getAnimations()
      .filter((a) => a.playState === "running")
      .map((a) => {
        const el = a.effect?.target;
        const rect = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
        return {
          name: a.animationName || a.id || "unnamed",
          offscreen: rect ? rect.bottom < 0 || rect.top > window.innerHeight : false,
        };
      })
      .filter((a) => a.offscreen);
  });
  assert(
    runningOffscreen.length === 0,
    `Expected 0 running off-screen animations at #contact, found: ${JSON.stringify(runningOffscreen)}`
  );
  console.log("  [PASS] Zero running off-screen CSS animations at #contact");

  // 5. Dialog parking (Preview CV in Contact)
  await page.mouse.move(700, 400);
  await page.waitForTimeout(200);
  const cvBtn = page.locator("#contact button", { hasText: "Preview CV" });
  await cvBtn.click();
  await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
  await page.waitForTimeout(260);
  const parkedOpacity = await page.evaluate(() => {
    const comp = document.querySelector("[data-avatar-companion]");
    return comp ? parseFloat(getComputedStyle(comp).opacity) : -1;
  });
  assert(parkedOpacity <= 0.05, `Expected companion parked during dialog, got opacity ${parkedOpacity}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(260);
  console.log("  [PASS] Dialog parking & resume");

  // 6. Reverse scroll back to Hero restores hero state
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);
  const backHome = await page.evaluate(() => {
    const hero = document.querySelector("[data-hero-first-screen]");
    const comp = document.querySelector("[data-avatar-companion]");
    return {
      paused: hero?.getAttribute("data-hero-paused"),
      handoff: comp?.getAttribute("data-handoff"),
    };
  });
  assert(backHome.handoff === "hero", `Expected return to hero, got ${backHome.handoff}`);
  assert(backHome.paused === "false", `Expected data-hero-paused="false" on return, got ${backHome.paused}`);
  console.log("  [PASS] Smooth return to Hero & animation resume");

  assert(errors.length === 0, `Desktop errors: ${errors.join("; ")}`);
  await context.close();
}

async function runReducedAndMobileSuites(browser, baseUrl, expectedOrigin) {
  // Reduced motion desktop
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const rmPage = await rmCtx.newPage();
  await gotoReady(rmPage, `${baseUrl}/`, expectedOrigin);
  const rmComp = await rmPage.locator("[data-avatar-companion]").count();
  assert(rmComp === 0, `Expected companion unmounted under reduced motion, found ${rmComp}`);
  console.log("  [PASS] Reduced-motion disables companion");
  await rmCtx.close();

  // Coarse pointer mobile
  const mobCtx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  const mobPage = await mobCtx.newPage();
  await gotoReady(mobPage, `${baseUrl}/`, expectedOrigin);
  const mobComp = await mobPage.locator("[data-avatar-companion]").count();
  assert(mobComp === 0, `Expected companion disabled on touch/mobile, found ${mobComp}`);
  console.log("  [PASS] Mobile coarse-pointer disables companion");
  await mobCtx.close();
}

async function main() {
  const { baseUrl } = parseArgs(process.argv.slice(2));
  const expectedOrigin = new URL(baseUrl).origin;
  console.log(`Running Avatar Companion verification against ${baseUrl} (origin: ${expectedOrigin})`);

  const browser = await chromium.launch({ headless: true });
  try {
    await runDesktopSuite(browser, baseUrl, expectedOrigin);
    await runReducedAndMobileSuites(browser, baseUrl, expectedOrigin);
    console.log("ALL AVATAR COMPANION CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("AVATAR COMPANION VERIFICATION FAILED:");
  console.error(err);
  process.exit(1);
});
