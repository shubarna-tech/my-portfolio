#!/usr/bin/env node
/**
 * Playwright verification suite for the Antigravity Avatar Feature:
 * - Centered orbital opening hero scene ([data-incident-scene], [data-hero-avatar],
 *   4 orbiting matte-clay DevOps satellites: 01 · ALERT, 02 · DIAGNOSIS,
 *   03 · RECOVERY, CI/CD · SECURITY)
 * - Interactive click-for-thought [data-avatar-tip] speech bubble (open, cycle, dismiss)
 * - Handoff store between [data-hero-first-screen] and page-shell companion (44x82)
 * - Pointer following, stationary-pointer scroll alignment, 4-edge 12px clamping
 * - Direct section jumps (#work, #play, #contact), repeat scroll, footer passthrough
 * - CvPreview dialog & Contact me popover parking
 * - Reduced motion & coarse-pointer mobile static presentation
 * - Light & dark theme WCAG 2.2 AA contrast + 60 FPS rAF frame pacing
 *
 * Usage:
 *   node scripts/verify-avatar-companion.mjs --url http://localhost:3000
 */

import process from "node:process";
import { chromium } from "playwright";

let AxeBuilder = null;
try {
  ({ default: AxeBuilder } = await import("@axe-core/playwright"));
} catch {
  console.log("[INFO] @axe-core/playwright not installed; skipping axe scan.");
}

const ORBIT_SATELLITE_LABELS = [
  "01 · ALERT",
  "02 · DIAGNOSIS",
  "03 · RECOVERY",
  "CI/CD · SECURITY",
];

function parseArgs(argv) {
  let url = "http://localhost:3000";
  for (let i = 2; i < argv.length; i += 1) {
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

async function gotoReady(page, url) {
  await page.goto(url, { waitUntil: "load", timeout: 30000 });
  await page.waitForSelector("[data-hero-first-screen]", { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const coarse = window.matchMedia("(pointer: coarse), (hover: none)").matches;
      const scene = document.querySelector("[data-incident-scene]");
      const companion = document.querySelector("[data-avatar-companion]");
      const heroImgs = Array.from(document.querySelectorAll("[data-hero-avatar] img"));
      const heroImgsLoaded = heroImgs.length > 0 && heroImgs.every((img) => img.complete);
      if (!heroImgsLoaded) return false;
      if (reduced || coarse) {
        return scene?.getAttribute("data-static") === "true" && companion === null;
      }
      const compImgs = companion ? Array.from(companion.querySelectorAll("img")) : [];
      return (
        companion !== null &&
        compImgs.length > 0 &&
        compImgs.every((img) => img.complete)
      );
    },
    null,
    { timeout: 10000 }
  );
  await page.waitForTimeout(120);
}

async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    try {
      localStorage.setItem("theme", t);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
  }, theme);
  await page.waitForTimeout(100);
}

async function getTelemetry(page) {
  return page.evaluate((satelliteLabels) => {
    const introCopy =
      document.querySelector(".intro-copy") ??
      document.querySelector("[data-hero-first-screen]");
    const firstScreen = document.querySelector("[data-hero-first-screen]");
    const heroAvatar = document.querySelector("[data-hero-avatar]");
    const companion = document.querySelector("[data-avatar-companion]");
    const incidentScene = document.querySelector("[data-incident-scene]");
    const filmStage = document.getElementById("intro-film-stage");
    const heroInner = document.querySelector(".intro-hero-inner");
    const scrollCue = document.querySelector(".hero-scroll-cue");

    const heroImgs = heroAvatar ? Array.from(heroAvatar.querySelectorAll("img")) : [];
    const compImgs = companion ? Array.from(companion.querySelectorAll("img")) : [];

    const heroStyle = heroAvatar ? window.getComputedStyle(heroAvatar) : null;
    const compStyle = companion ? window.getComputedStyle(companion) : null;

    const focusableInComp = companion
      ? companion.querySelectorAll(
          'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ).length
      : 0;

    const sceneRect = incidentScene ? incidentScene.getBoundingClientRect().toJSON() : null;
    const clientWidth = document.documentElement.clientWidth;
    const innerHeight = window.innerHeight;

    const findSatellite = (label) => {
      if (!incidentScene || !sceneRect) {
        return { label, found: false };
      }

      const norm = (str) => str.replace(/\s+/g, " ").trim();
      const allEls = Array.from(incidentScene.querySelectorAll("*")).filter((el) => {
        if (el.closest(".sr-only")) return false;
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2;
      });

      const candidates = allEls.filter((el) => {
        if (!norm(el.textContent ?? "").includes(label)) return false;
        const hasChildMatch = Array.from(el.children).some((child) => {
          if (child.closest(".sr-only") || child.classList.contains("sr-only")) return false;
          const cr = child.getBoundingClientRect();
          return cr.width > 2 && cr.height > 2 && norm(child.textContent ?? "").includes(label);
        });
        return !hasChildMatch;
      });

      const labelEl = candidates[0] ?? null;
      if (!labelEl) {
        return { label, found: false };
      }

      let satEl = labelEl.closest(
        "[data-orbit-card], [data-orbit-node], [data-satellite], [data-incident-node]"
      );
      if (!satEl || !incidentScene.contains(satEl)) {
        satEl = labelEl;
        let cur = labelEl.parentElement;
        while (cur && cur !== incidentScene) {
          if (heroAvatar && (cur === heroAvatar || cur.contains(heroAvatar))) {
            break;
          }
          const cr = cur.getBoundingClientRect();
          if (cr.width >= sceneRect.width * 0.88 && cr.height >= sceneRect.height * 0.88) {
            break;
          }
          const cs = window.getComputedStyle(cur);
          const hasChrome =
            Number.parseFloat(cs.borderTopWidth) > 0 ||
            Number.parseFloat(cs.borderRadius) > 0 ||
            (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent");
          if (hasChrome) {
            satEl = cur;
          }
          cur = cur.parentElement;
        }
      }

      const rect = satEl.getBoundingClientRect().toJSON();
      const satStyle = window.getComputedStyle(satEl);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        satStyle.visibility !== "hidden" &&
        Number.parseFloat(satStyle.opacity || "1") > 0.1;

      const textOverflow =
        (labelEl.clientWidth > 0 && labelEl.scrollWidth > labelEl.clientWidth + 2) ||
        (satEl.clientWidth > 0 && satEl.scrollWidth > satEl.clientWidth + 2);

      let clippedBy = null;
      let anc = satEl.parentElement;
      while (anc && anc !== document.documentElement) {
        const as = window.getComputedStyle(anc);
        const ar = anc.getBoundingClientRect();
        const clipsX = as.overflowX === "hidden" || as.overflowX === "clip";
        const clipsY = as.overflowY === "hidden" || as.overflowY === "clip";
        if (clipsX && (rect.left < ar.left - 1.5 || rect.right > ar.right + 1.5)) {
          clippedBy = `${anc.tagName.toLowerCase()} (overflow-x: ${as.overflowX})`;
          break;
        }
        if (clipsY && (rect.top < ar.top - 1.5 || rect.bottom > ar.bottom + 1.5)) {
          clippedBy = `${anc.tagName.toLowerCase()} (overflow-y: ${as.overflowY})`;
          break;
        }
        if (anc === introCopy) break;
        anc = anc.parentElement;
      }

      return {
        label,
        found: true,
        visible,
        textOverflow,
        clippedBy,
        rect,
      };
    };

    return {
      scrollY: window.scrollY,
      innerWidth: window.innerWidth,
      innerHeight,
      clientWidth,
      clientHeight: document.documentElement.clientHeight,
      overflowPx:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      introCopyRect: introCopy ? introCopy.getBoundingClientRect().toJSON() : null,
      firstScreenRect: firstScreen
        ? firstScreen.getBoundingClientRect().toJSON()
        : null,
      filmStageTop: filmStage ? filmStage.getBoundingClientRect().top : null,
      heroInnerRect: heroInner
        ? heroInner.getBoundingClientRect().toJSON()
        : null,
      scrollCueRect: scrollCue
        ? scrollCue.getBoundingClientRect().toJSON()
        : null,
      incidentSceneRect: sceneRect,
      incidentScene: incidentScene
        ? {
            phase: incidentScene.getAttribute("data-phase"),
            isStatic: incidentScene.getAttribute("data-static"),
            text: incidentScene.textContent ?? "",
          }
        : null,
      satellites: satelliteLabels.map(findSatellite),
      heroAvatar: heroAvatar
        ? {
            count: document.querySelectorAll("[data-hero-avatar]").length,
            state: heroAvatar.getAttribute("data-avatar-state"),
            opacity: Number.parseFloat(heroStyle?.opacity ?? "1"),
            transform: heroStyle?.transform ?? "",
            rect: heroAvatar.getBoundingClientRect().toJSON(),
            naturalWidth:
              heroImgs.length > 0 && heroImgs.every((img) => img.complete && img.naturalWidth > 0)
                ? heroImgs[0].naturalWidth
                : 0,
          }
        : null,
      companion: companion
        ? {
            count: document.querySelectorAll("[data-avatar-companion]").length,
            handoff: companion.getAttribute("data-handoff"),
            opacity: Number.parseFloat(compStyle?.opacity ?? "0"),
            transform: compStyle?.transform ?? "",
            pointerEvents: compStyle?.pointerEvents ?? "",
            userSelect: compStyle?.userSelect ?? "",
            touchAction: compStyle?.touchAction ?? "",
            ariaHidden: companion.getAttribute("aria-hidden"),
            tabIndexAttr: companion.getAttribute("tabindex"),
            focusableInComp,
            rect: companion.getBoundingClientRect().toJSON(),
            naturalWidth:
              compImgs.length > 0 && compImgs.every((img) => img.complete && img.naturalWidth > 0)
                ? compImgs[0].naturalWidth
                : 0,
            imageSizes: compImgs.map((img) => ({
              src: img.getAttribute("src"),
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
            })),
          }
        : { count: 0 },
    };
  }, ORBIT_SATELLITE_LABELS);
}

function assertCenteredOrbitalHero(t, label) {
  assert(t.introCopyRect !== null, `${label}: missing .intro-copy container`);
  assert(t.incidentSceneRect !== null, `${label}: missing [data-incident-scene]`);
  assert(t.heroAvatar !== null, `${label}: missing [data-hero-avatar]`);

  assert(
    t.incidentSceneRect.width > 0 && t.incidentSceneRect.height > 0,
    `${label}: [data-incident-scene] has zero dimensions`
  );
  assert(
    t.heroAvatar.rect.width > 0 && t.heroAvatar.rect.height > 0,
    `${label}: [data-hero-avatar] has zero dimensions`
  );
  assert(
    t.incidentSceneRect.left >= -0.5 &&
      t.incidentSceneRect.right <= t.clientWidth + 0.5,
    `${label}: [data-incident-scene] overflows horizontally: ${JSON.stringify(t.incidentSceneRect)}`
  );
  assert(
    t.heroAvatar.rect.left >= -0.5 &&
      t.heroAvatar.rect.right <= t.clientWidth + 0.5,
    `${label}: [data-hero-avatar] overflows horizontally: ${JSON.stringify(t.heroAvatar.rect)}`
  );

  const introCenter = (t.introCopyRect.left + t.introCopyRect.right) / 2;
  const sceneCenter = (t.incidentSceneRect.left + t.incidentSceneRect.right) / 2;
  const avatarCenter = (t.heroAvatar.rect.left + t.heroAvatar.rect.right) / 2;

  assert(
    Math.abs(sceneCenter - introCenter) <= 32,
    `${label}: [data-incident-scene] not centered horizontally in .intro-copy (sceneCenter=${sceneCenter.toFixed(1)}, introCenter=${introCenter.toFixed(1)})`
  );
  assert(
    Math.abs(avatarCenter - introCenter) <= 48,
    `${label}: [data-hero-avatar] not centered horizontally in .intro-copy (avatarCenter=${avatarCenter.toFixed(1)}, introCenter=${introCenter.toFixed(1)})`
  );

  assert(
    t.satellites.length === 4,
    `${label}: expected 4 orbiting satellites, got ${t.satellites.length}`
  );
  for (const sat of t.satellites) {
    assert(sat.found, `${label}: missing satellite "${sat.label}" inside [data-incident-scene]`);
    assert(sat.visible, `${label}: satellite "${sat.label}" is not visible`);
    assert(
      !sat.clippedBy,
      `${label}: satellite "${sat.label}" clipped by ${sat.clippedBy}: ${JSON.stringify(sat.rect)}`
    );
    assert(
      !sat.textOverflow,
      `${label}: satellite "${sat.label}" text overflows its container`
    );
    assert(
      sat.rect.left >= -0.5 &&
        sat.rect.right <= t.clientWidth + 0.5 &&
        sat.rect.top >= -0.5 &&
        sat.rect.bottom <= t.innerHeight + 0.5,
      `${label}: satellite "${sat.label}" clipped/overflows viewport (${t.clientWidth}x${t.innerHeight}): ${JSON.stringify(sat.rect)}`
    );
  }

  for (let i = 0; i < t.satellites.length; i += 1) {
    for (let j = i + 1; j < t.satellites.length; j += 1) {
      const a = t.satellites[i].rect;
      const b = t.satellites[j].rect;
      const overlapW = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const overlapH = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      const overlapArea = overlapW * overlapH;
      const minArea = Math.min(a.width * a.height, b.width * b.height);
      assert(
        minArea === 0 || overlapArea / minArea < 0.2,
        `${label}: satellites "${t.satellites[i].label}" and "${t.satellites[j].label}" overlap`
      );
    }
  }
}

async function verifyHeroAvatarSpeechBubble(page, label) {
  const explicitBtn = page
    .locator('button[data-hero-avatar], [data-hero-avatar] button:not([data-avatar-tip] button)')
    .first();
  const clickTarget =
    (await explicitBtn.count()) > 0
      ? explicitBtn
      : page.locator("[data-hero-avatar]").first();

  await clickTarget.click();

  const tipLocator = page.locator("[data-avatar-tip]").first();
  await tipLocator.waitFor({ state: "visible", timeout: 2500 });

  const tip1 = await page.evaluate(() => {
    const tip = document.querySelector("[data-avatar-tip]");
    if (!tip) return null;
    const rect = tip.getBoundingClientRect().toJSON();
    const text = (tip.textContent ?? "").replace(/\s+/g, " ").trim();
    const innerText = (
      tip instanceof HTMLElement ? tip.innerText : tip.textContent ?? ""
    )
      .replace(/\s+/g, " ")
      .trim();
    return {
      rect,
      text,
      innerText,
      clientWidth: document.documentElement.clientWidth,
      innerHeight: window.innerHeight,
    };
  });

  assert(
    tip1 && tip1.innerText.length > 0,
    `${label}: [data-avatar-tip] speech bubble rendered with empty text`
  );
  assert(
    tip1.rect.width > 0 &&
      tip1.rect.height > 0 &&
      tip1.rect.left >= -0.5 &&
      tip1.rect.right <= tip1.clientWidth + 0.5 &&
      tip1.rect.top >= -0.5 &&
      tip1.rect.bottom <= tip1.innerHeight + 0.5,
    `${label}: [data-avatar-tip] speech bubble clipped or outside viewport: ${JSON.stringify(tip1.rect)}`
  );

  // Second click cycles to a different DevOps insight tip
  await clickTarget.click();
  await page.waitForFunction(
    (prevText) => {
      const tip = document.querySelector("[data-avatar-tip]");
      if (!tip) return false;
      const nextText = (tip.textContent ?? "").replace(/\s+/g, " ").trim();
      return nextText.length > 0 && nextText !== prevText;
    },
    tip1.text,
    { timeout: 2500 }
  );

  const tip2Inner = (await tipLocator.innerText()).replace(/\s+/g, " ").trim();
  assert(
    tip2Inner.length > 0 && tip2Inner !== tip1.innerText,
    `${label}: clicking [data-hero-avatar] again did not cycle to a different DevOps tip`
  );

  // Press Escape (or click close button) to dismiss the speech bubble
  await page.keyboard.press("Escape");
  let dismissed = false;
  try {
    await tipLocator.waitFor({ state: "hidden", timeout: 1200 });
    dismissed = true;
  } catch {
    const closeBtn = tipLocator
      .locator('button, [role="button"], [aria-label*="close" i], [aria-label*="dismiss" i]')
      .first();
    if ((await closeBtn.count()) > 0) {
      await closeBtn.click();
      await tipLocator.waitFor({ state: "hidden", timeout: 1500 });
      dismissed = true;
    }
  }
  assert(dismissed, `${label}: [data-avatar-tip] did not dismiss via Escape or close control`);
}

async function waitForCompanionState(page, expectedVisible, label) {
  await page.waitForFunction(
    (visible) => {
      const comp = document.querySelector("[data-avatar-companion]");
      if (!comp) return false;
      const op = Number.parseFloat(window.getComputedStyle(comp).opacity);
      return visible ? op > 0.92 : op < 0.05;
    },
    expectedVisible,
    { timeout: 3000 }
  );

  // Wait briefly for exponential damping to settle
  let prev = null;
  for (let i = 0; i < 18; i += 1) {
    await page.waitForTimeout(35);
    const t = await getTelemetry(page);
    if (!t.companion || t.companion.count === 0) break;
    const { left, top } = t.companion.rect;
    if (
      prev &&
      Math.abs(prev.left - left) < 0.25 &&
      Math.abs(prev.top - top) < 0.25
    ) {
      return t;
    }
    prev = { left, top };
  }
  const finalT = await getTelemetry(page);
  assert(
    expectedVisible
      ? finalT.companion.opacity > 0.9
      : finalT.companion.opacity < 0.05,
    `${label}: unexpected companion opacity ${finalT.companion.opacity}`
  );
  return finalT;
}

async function waitForHeroAvatarOpacity(page, expectedVisible, label) {
  await page.waitForFunction(
    (visible) => {
      const hero = document.querySelector("[data-hero-avatar]");
      if (!hero) return false;
      const op = Number.parseFloat(window.getComputedStyle(hero).opacity);
      return visible ? op > 0.92 : op < 0.05;
    },
    expectedVisible,
    { timeout: 3000 }
  );
  const t = await getTelemetry(page);
  assert(
    expectedVisible
      ? t.heroAvatar.opacity > 0.9
      : t.heroAvatar.opacity < 0.05,
    `${label}: unexpected hero avatar opacity ${t.heroAvatar.opacity}`
  );
  return t;
}

async function assertNoDuplicateCrispAvatars(page, label) {
  const t = await getTelemetry(page);
  if (t.companion.count > 0 && t.heroAvatar) {
    const bothCrisp =
      t.heroAvatar.opacity > 0.5 && t.companion.opacity > 0.5;
    assert(
      !bothCrisp,
      `${label}: duplicate crisp avatars detected (hero=${t.heroAvatar.opacity}, companion=${t.companion.opacity})`
    );
  }
}

async function runAxeOnHero(page, label) {
  if (!AxeBuilder) return;
  const results = await new AxeBuilder({ page })
    .include(".intro-stage")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  assert(
    serious.length === 0,
    `${label}: axe serious/critical violations: ${JSON.stringify(
      serious.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
      }))
    )}`
  );
}

function attachRuntimeGuards(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("requestfailed", (req) => {
    errors.push(
      `requestfailed: ${req.method()} ${req.url()} (${req.failure()?.errorText ?? "failed"})`
    );
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      errors.push(`HTTP ${res.status()}: ${res.url()}`);
    }
  });
  return errors;
}

async function runDesktopFullSuite(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  try {
    const page = await context.newPage();
    const errors = attachRuntimeGuards(page);

    await gotoReady(page, `${baseUrl}/`);
    await applyTheme(page, "light");

    // 1. Initial load & centered orbital hero scene geometry
    const init = await getTelemetry(page);
    assert(init.overflowPx <= 0, `[desktop light] horizontal overflow ${init.overflowPx}px`);
    assert(init.heroAvatar?.count === 1, `[desktop light] expected 1 [data-hero-avatar], got ${init.heroAvatar?.count}`);
    assert(init.heroAvatar.opacity > 0.9, `[desktop light] hero avatar should be visible on load`);
    assert(init.heroAvatar.naturalWidth > 0, `[desktop light] hero avatar image failed to load`);
    assert(init.companion.count === 1, `[desktop light] expected 1 [data-avatar-companion]`);
    assert(init.companion.handoff === "hero", `[desktop light] expected initial handoff="hero"`);
    assert(init.companion.opacity < 0.01, `[desktop light] companion should be hidden initially`);
    assert(init.companion.pointerEvents === "none", `[desktop light] companion pointer-events must be none`);
    assert(init.companion.ariaHidden === "true", `[desktop light] companion aria-hidden must be true`);
    assert(init.companion.focusableInComp === 0, `[desktop light] companion must have 0 focusable children`);
    assert(init.companion.naturalWidth > 0, `[desktop light] companion images failed to load`);
    assert(
      init.filmStageTop !== null && init.filmStageTop >= init.innerHeight - 1,
      `[desktop light] zero tray peek failed: #intro-film-stage top=${init.filmStageTop} < vh=${init.innerHeight}`
    );
    assert(
      init.scrollCueRect && init.scrollCueRect.bottom <= init.innerHeight,
      `[desktop light] scroll cue clipped below initial viewport`
    );

    assertCenteredOrbitalHero(init, "[desktop 1440x900 light]");

    // Check optional animated phase progression if data-phase is present
    const startPhase = init.incidentScene?.phase;
    if (startPhase !== null) {
      await page.waitForFunction(
        (prev) => {
          const el = document.querySelector("[data-incident-scene]");
          return el && el.getAttribute("data-phase") !== prev;
        },
        startPhase,
        { timeout: 3500 }
      );
    }

    // Test interactive click-for-thought speech bubble
    await verifyHeroAvatarSpeechBubble(page, "[desktop 1440x900 light]");

    await runAxeOnHero(page, "[desktop 1440x900 light hero]");
    results.push("PASS [desktop 1440x900 light] centered orbital hero, 4 satellites, click-for-thought tip, zero tray peek & axe");

    // 2. Stationary-pointer scroll alignment & hero exit / return
    await page.mouse.move(540, 380);
    await page.waitForTimeout(80);
    await page.evaluate(() => {
      const hero = document.querySelector("[data-hero-first-screen]");
      const bottom = hero ? hero.getBoundingClientRect().bottom + window.scrollY : 900;
      window.scrollTo({ top: Math.ceil(bottom + 140), behavior: "instant" });
    });

    await waitForHeroAvatarOpacity(page, false, "[desktop] hero exit");
    const afterExit = await waitForCompanionState(page, true, "[desktop] stationary-pointer handoff");
    assert(
      Math.abs(afterExit.companion.rect.left - (540 + 18)) <= 3 &&
        Math.abs(afterExit.companion.rect.top - (380 + 18)) <= 3,
      `[desktop] stationary-pointer alignment drift on handoff: got (${afterExit.companion.rect.left}, ${afterExit.companion.rect.top}), expected (558, 398)`
    );
    assert(
      Math.abs(afterExit.companion.rect.width - 44) <= 4 &&
        Math.abs(afterExit.companion.rect.height - 82) <= 4,
      `[desktop] companion natural-proportion dimensions mismatch: got ${afterExit.companion.rect.width}x${afterExit.companion.rect.height}, expected ~44x82`
    );
    await assertNoDuplicateCrispAvatars(page, "[desktop] after hero exit");

    // Continue scrolling down with stationary pointer
    await page.evaluate(() => window.scrollBy({ top: 1800, behavior: "instant" }));
    await page.waitForTimeout(120);
    const afterScroll = await getTelemetry(page);
    assert(
      afterScroll.companion.opacity > 0.9 &&
        Math.abs(afterScroll.companion.rect.left - 558) <= 3 &&
        Math.abs(afterScroll.companion.rect.top - 398) <= 3,
      `[desktop] companion drifted during stationary-pointer scroll: (${afterScroll.companion.rect.left}, ${afterScroll.companion.rect.top})`
    );

    // Reverse handoff back to hero
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await waitForCompanionState(page, false, "[desktop] reverse handoff");
    await waitForHeroAvatarOpacity(page, true, "[desktop] hero return");
    await assertNoDuplicateCrispAvatars(page, "[desktop] after hero return");
    results.push("PASS [desktop 1440x900] hero exit/return, 44x82 companion & stationary-pointer scroll alignment");

    // 3. Repeat rapid forward/reverse scroll
    const scrollStops = [1200, 2600, 4200, 1400, 0, 2200, 0];
    for (const y of scrollStops) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(90);
      await assertNoDuplicateCrispAvatars(page, `[desktop] rapid scroll y=${y}`);
    }
    results.push("PASS [desktop 1440x900] repeat forward/reverse scroll without duplicate avatar");

    // 4. Multi-direction follow & 4-edge clamping
    await page.evaluate(() => {
      const work = document.getElementById("work");
      if (work) work.scrollIntoView({ behavior: "instant" });
    });
    await waitForCompanionState(page, true, "[desktop] at #work");

    const quadrants = [
      [340, 280],
      [1080, 280],
      [1080, 660],
      [340, 660],
    ];
    for (const [x, y] of quadrants) {
      await page.mouse.move(x, y, { steps: 6 });
      const t = await waitForCompanionState(page, true, `[desktop] move (${x},${y})`);
      assert(
        Math.abs(t.companion.rect.left - (x + 18)) <= 4 &&
          Math.abs(t.companion.rect.top - (y + 18)) <= 4,
        `[desktop] pointer follow mismatch at (${x},${y}): got (${t.companion.rect.left}, ${t.companion.rect.top})`
      );
    }

    const edges = [
      [2, 2],
      [1438, 2],
      [2, 898],
      [1438, 898],
    ];
    for (const [x, y] of edges) {
      await page.mouse.move(x, y, { steps: 4 });
      const t = await waitForCompanionState(page, true, `[desktop] edge (${x},${y})`);
      const r = t.companion.rect;
      assert(
        r.left >= 11.5 && r.top >= 11.5 && r.right <= 1440 - 11.5 && r.bottom <= 900 - 11.5,
        `[desktop] 12px edge clamping failed at (${x},${y}): rect=${JSON.stringify(r)}`
      );
    }
    results.push("PASS [desktop 1440x900] all-direction pointer follow & 4-edge 12px clamping");

    // 5. Pointer leave & re-entry
    await page.evaluate(() => {
      document.documentElement.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false }));
    });
    await waitForCompanionState(page, false, "[desktop] mouseleave park");
    await page.mouse.move(820, 480);
    const reentered = await waitForCompanionState(page, true, "[desktop] pointer re-entry");
    assert(
      Math.abs(reentered.companion.rect.left - (820 + 18)) <= 4 &&
        Math.abs(reentered.companion.rect.top - (480 + 18)) <= 4,
      `[desktop] re-entry snap mismatch: (${reentered.companion.rect.left}, ${reentered.companion.rect.top})`
    );
    results.push("PASS [desktop 1440x900] mouseleave parking & clean re-entry");

    // 6. Footer visibility & click passthrough
    const footer = page.locator("footer");
    await footer.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const backToTop = footer.locator('a[href="#top"]');
    const btnBox = await backToTop.boundingBox();
    assert(btnBox !== null, "[desktop] footer Back to top button missing");
    await page.mouse.move(btnBox.x + btnBox.width / 2, btnBox.y + btnBox.height / 2);
    await waitForCompanionState(page, true, "[desktop] companion visible over footer");
    await backToTop.click();
    await page.waitForFunction(() => window.scrollY < 10, null, { timeout: 3500 });
    await waitForHeroAvatarOpacity(page, true, "[desktop] Back to top restores hero avatar");
    results.push("PASS [desktop 1440x900] footer companion visibility & click passthrough");

    // 7. CvPreview dialog & Contact me popover parking
    const contactBtn = page.locator('#contact button:has-text("Preview CV")');
    await contactBtn.scrollIntoViewIfNeeded();
    await page.mouse.move(480, 420);
    await waitForCompanionState(page, true, "[desktop] before CvPreview dialog");
    await contactBtn.click();
    await page.locator('[role="dialog"]').first().waitFor({ state: "visible", timeout: 3000 });
    await waitForCompanionState(page, false, "[desktop] parked while CvPreview dialog open");
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.querySelector('[role="dialog"]:not([data-state="closed"])') === null,
      null,
      { timeout: 2000 }
    );
    await waitForCompanionState(page, true, "[desktop] restored after CvPreview closes");

    // Contact me popover test across hero boundary
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await waitForHeroAvatarOpacity(page, true, "[desktop] at top before Contact me");
    const headerContactBtn = page.locator('header button:has-text("Contact me")');
    await headerContactBtn.click();
    await page.locator('[data-slot="popover-content"][data-state="open"]').waitFor({ state: "visible", timeout: 2000 });
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    await page.mouse.move(500, 440);
    await page.waitForTimeout(180);
    const duringPopover = await getTelemetry(page);
    assert(
      duringPopover.companion.opacity < 0.05,
      `[desktop] companion should park while Contact me popover open (opacity=${duringPopover.companion.opacity})`
    );
    await page.keyboard.press("Escape");
    await waitForCompanionState(page, true, "[desktop] restored after Contact me popover closes");
    results.push("PASS [desktop 1440x900] CvPreview dialog & Contact me popover parking");

    // 8. 60 FPS rAF frame pacing check during pointer chase + scroll (below WebGL runway)
    await page.evaluate(() => window.scrollTo({ top: 4300, behavior: "instant" }));
    await page.mouse.move(320, 320);
    await waitForCompanionState(page, true, "[desktop] fps warmup");

    const perfPromise = page.evaluate(() => {
      return new Promise((resolve) => {
        const deltas = [];
        let last = 0;
        let count = 0;
        const startY = window.scrollY;
        function step(now) {
          if (last > 0) {
            deltas.push(now - last);
          }
          last = now;
          count += 1;
          window.scrollTo({ top: startY + count * 14, behavior: "instant" });
          if (count <= 55) {
            requestAnimationFrame(step);
          } else {
            const sorted = [...deltas].sort((a, b) => a - b);
            const sum = deltas.reduce((a, b) => a + b, 0);
            const avgMs = sum / deltas.length;
            const p50Ms = sorted[Math.floor(sorted.length * 0.5)] ?? avgMs;
            const p95Ms = sorted[Math.floor(sorted.length * 0.95)] ?? avgMs;
            const maxMs = sorted[sorted.length - 1] ?? avgMs;
            resolve({
              frameCount: deltas.length,
              avgFps: 1000 / avgMs,
              p50Ms,
              p95Ms,
              maxMs,
            });
          }
        }
        requestAnimationFrame(step);
      });
    });

    await page.mouse.move(1020, 620, { steps: 48 });
    const fps = await perfPromise;
    assert(
      fps.frameCount >= 45 && fps.p50Ms <= 20 && fps.avgFps >= 48,
      `[desktop] rAF frame pacing below threshold: ${JSON.stringify(fps)}`
    );
    results.push(
      `PASS [desktop 1440x900] rAF pacing: avgFps=${fps.avgFps.toFixed(1)}, p50=${fps.p50Ms.toFixed(1)}ms, p95=${fps.p95Ms.toFixed(1)}ms, max=${fps.maxMs.toFixed(1)}ms`
    );

    // 9. Dark theme verification & axe check
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await applyTheme(page, "dark");
    await waitForHeroAvatarOpacity(page, true, "[desktop dark] hero return");
    const darkHero = await getTelemetry(page);
    assertCenteredOrbitalHero(darkHero, "[desktop 1440x900 dark]");
    await runAxeOnHero(page, "[desktop 1440x900 dark hero]");
    results.push("PASS [desktop 1440x900 dark] centered orbital hero, contrast & axe audit");

    assert(errors.length === 0, `[desktop] runtime errors: ${errors.join(" | ")}`);
    await page.close();
  } finally {
    await context.close();
  }

  return results;
}

async function runDirectSectionJumps(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  try {
    for (const hash of ["#work", "#play", "#contact"]) {
      const page = await context.newPage();
      const errors = attachRuntimeGuards(page);

      await gotoReady(page, `${baseUrl}/${hash}`);
      await page.waitForFunction(
        () => {
          const comp = document.querySelector("[data-avatar-companion]");
          return comp?.getAttribute("data-handoff") === "companion";
        },
        null,
        { timeout: 4000 }
      );
      await waitForHeroAvatarOpacity(page, false, `[direct ${hash}] hero avatar fade out`);

      const initial = await getTelemetry(page);
      assert(
        initial.companion.handoff === "companion",
        `[direct ${hash}] expected handoff="companion", got ${initial.companion.handoff}`
      );
      assert(
        initial.companion.opacity < 0.01,
        `[direct ${hash}] companion should stay parked until pointer moves (opacity=${initial.companion.opacity})`
      );

      await page.mouse.move(640, 380);
      const afterMove = await waitForCompanionState(page, true, `[direct ${hash}] pointer reveal`);
      assert(
        Math.abs(afterMove.companion.rect.left - (640 + 18)) <= 4 &&
          Math.abs(afterMove.companion.rect.top - (380 + 18)) <= 4,
        `[direct ${hash}] companion did not snap to pointer: (${afterMove.companion.rect.left}, ${afterMove.companion.rect.top})`
      );

      assert(errors.length === 0, `[direct ${hash}] runtime errors: ${errors.join(" | ")}`);
      results.push(`PASS [desktop 1440x900] direct load ${hash} handoff`);
      await page.close();
    }
  } finally {
    await context.close();
  }

  return results;
}

async function runReducedMotionSuite(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });

  try {
    const page = await context.newPage();
    const errors = attachRuntimeGuards(page);

    for (const theme of ["light", "dark"]) {
      await gotoReady(page, `${baseUrl}/`);
      await applyTheme(page, theme);

      const t = await getTelemetry(page);
      assert(
        t.companion.count === 0,
        `[reduced ${theme}] companion must not render under reduced motion`
      );
      assert(
        t.heroAvatar?.opacity === 1,
        `[reduced ${theme}] hero avatar must remain visible at opacity=1`
      );
      assert(
        t.incidentScene?.isStatic === "true",
        `[reduced ${theme}] incident scene must use static presentation`
      );
      if (t.incidentScene?.phase !== null) {
        assert(
          t.incidentScene.phase === "recovery",
          `[reduced ${theme}] incident scene must be static recovery mode, got ${t.incidentScene.phase}`
        );
      }

      assertCenteredOrbitalHero(t, `[reduced ${theme}]`);

      await page.waitForTimeout(2300);
      const afterWait = await getTelemetry(page);
      if (t.incidentScene?.phase !== null) {
        assert(
          afterWait.incidentScene?.phase === "recovery",
          `[reduced ${theme}] phase should remain static after 2.3s`
        );
      }

      await runAxeOnHero(page, `[reduced ${theme}]`);
      assert(errors.length === 0, `[reduced ${theme}] runtime errors: ${errors.join(" | ")}`);
      results.push(`PASS [desktop 1440x900 ${theme} reduced-motion] static centered orbital scene, no companion, axe`);
    }

    await page.close();
  } finally {
    await context.close();
  }

  return results;
}

async function runMobileCoarseSuite(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  try {
    const page = await context.newPage();
    const errors = attachRuntimeGuards(page);

    for (const theme of ["light", "dark"]) {
      await gotoReady(page, `${baseUrl}/`);
      await applyTheme(page, theme);

      const t = await getTelemetry(page);
      assert(t.overflowPx <= 0, `[mobile ${theme}] horizontal overflow ${t.overflowPx}px`);
      assert(
        t.companion.count === 0,
        `[mobile ${theme}] companion must not render on coarse pointer`
      );
      assert(
        t.heroAvatar?.count === 1 && t.heroAvatar.opacity === 1 && t.heroAvatar.naturalWidth > 0,
        `[mobile ${theme}] hero avatar missing or hidden`
      );
      assert(
        t.incidentScene?.isStatic === "true",
        `[mobile ${theme}] incident scene must use static presentation on coarse pointer`
      );

      assertCenteredOrbitalHero(t, `[mobile 375x812 ${theme}]`);

      assert(
        t.filmStageTop !== null && t.filmStageTop >= 811,
        `[mobile ${theme}] #intro-film-stage peeked above 812px fold (top=${t.filmStageTop})`
      );
      assert(
        t.scrollCueRect && t.scrollCueRect.bottom <= 812,
        `[mobile ${theme}] scroll cue clipped below 812px viewport (bottom=${t.scrollCueRect?.bottom})`
      );

      await runAxeOnHero(page, `[mobile 375x812 ${theme}]`);
      assert(errors.length === 0, `[mobile ${theme}] runtime errors: ${errors.join(" | ")}`);
      results.push(`PASS [mobile 375x812 ${theme} coarse] centered orbital hero, 0 overflow, scrollCue<=812, static scene, axe`);
    }

    await page.close();
  } finally {
    await context.close();
  }

  return results;
}

async function main() {
  const { baseUrl } = parseArgs(process.argv.slice(2));
  console.log(`Running Avatar & Companion verification against ${baseUrl}`);

  const browser = await chromium.launch({ headless: true });
  try {
    const allResults = [
      ...(await runDesktopFullSuite(browser, baseUrl)),
      ...(await runDirectSectionJumps(browser, baseUrl)),
      ...(await runReducedMotionSuite(browser, baseUrl)),
      ...(await runMobileCoarseSuite(browser, baseUrl)),
    ];

    for (const line of allResults) {
      console.log(line);
    }
    console.log(`\nALL ${allResults.length} AVATAR & COMPANION CHECKS PASSED.`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("\nAVATAR & COMPANION VERIFICATION FAILED:");
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
