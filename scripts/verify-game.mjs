#!/usr/bin/env node
/**
 * End-to-end Playwright verification for the On Call portfolio game at /#play.
 *
 * Usage:
 *   node scripts/verify-game.mjs --url http://localhost:3000
 */

import process from "node:process";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const FORBIDDEN_EMPLOYERS = [
  "ureka",
  "paaspay",
  "cloud himalaya",
  "cloud8",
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

async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    try {
      localStorage.setItem("theme", t);
    } catch {
      // Ignore
    }
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
  }, theme);
  await page.waitForTimeout(100);
}

async function assertNoOverflowAndCleanText(page, label) {
  const report = await page.evaluate((employers) => {
    const doc = document.documentElement;
    const overflowPx = doc.scrollWidth - doc.clientWidth;
    const play = document.querySelector("#play");
    const playText = (play?.textContent ?? "").toLowerCase();
    const leaked = employers.filter((e) => playText.includes(e));

    const brokenImgs = Array.from(play?.querySelectorAll("img") ?? [])
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute("src") ?? "<unknown>");

    const smallTargets = [];
    const isNarrowMobile = window.innerWidth <= 400;
    const minTarget = isNarrowMobile ? 43.5 : 23.5;
    for (const btn of play?.querySelectorAll("button, input") ?? []) {
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.width < minTarget || rect.height < minTarget) {
        smallTargets.push({
          text: (btn.textContent ?? btn.getAttribute("aria-label") ?? "").trim().slice(0, 32),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        });
      }
    }

    return { overflowPx, leaked, brokenImgs, smallTargets, minTarget };
  }, FORBIDDEN_EMPLOYERS);

  assert(
    report.overflowPx <= 0,
    `${label}: horizontal overflow ${report.overflowPx}px`
  );
  assert(
    report.leaked.length === 0,
    `${label}: forbidden employer text leaked: ${report.leaked.join(", ")}`
  );
  assert(
    report.brokenImgs.length === 0,
    `${label}: broken images in #play: ${report.brokenImgs.join(", ")}`
  );
  assert(
    report.smallTargets.length === 0,
    `${label}: controls <${Math.ceil(report.minTarget)}px: ${JSON.stringify(report.smallTargets)}`
  );
}

async function assertAxeClean(page, label) {
  await page.waitForTimeout(200);
  const results = await new AxeBuilder({ page })
    .include("#play")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  const serious = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious"
  );
  assert(
    serious.length === 0,
    `${label}: critical/serious Axe violations: ${JSON.stringify(
      serious.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((n) => ({
          html: n.html,
          summary: n.failureSummary,
        })),
      })),
      null,
      2
    )}`
  );
}

async function testGuidedMission1(page, label) {
  const play = page.locator("#play");
  await play.scrollIntoViewIfNeeded();

  // 1. Defaults to Guided mode with no terminal visible and no timers/scores
  assert(
    (await play.locator('[data-mode-btn="guided"]').getAttribute("aria-pressed")) === "true",
    `${label}: Expected Guided mode active by default`
  );
  assert(
    (await play.locator("#ops-shell-input").count()) === 0,
    `${label}: Ops terminal should be collapsed by default in Guided mode`
  );
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "alert",
    `${label}: Mission 1 should start in alert phase`
  );

  const firstText = (await play.textContent()) ?? "";
  assert(
    firstText.includes("Let's see where the message stopped."),
    `${label}: Missing opening guide line`
  );
  assert(
    !/T\+\d+s|\/ 100 pts/.test(firstText),
    `${label}: First play screen must not show timers or scores`
  );

  // Start button: "Help the server"
  const startBtn = play.locator('[data-start-mission="stuck-delivery-502"]');
  await startBtn.waitFor({ state: "visible" });
  await startBtn.click();

  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "investigating",
    `${label}: Expected investigating phase after clicking Help the server`
  );

  // Tap Visitor, Gateway, App
  for (const nodeId of ["visitor", "gateway", "app"]) {
    const node = play.locator(`[data-room-node="${nodeId}"]`);
    await node.click();
    assert(
      (await node.getAttribute("data-discovered")) === "true",
      `${label}: Node ${nodeId} should become discovered`
    );
  }

  // Repair gating: verification buttons disabled before safe fix
  const gate1 = play.locator('[data-gate-id="test-delivery"]');
  const gate2 = play.locator('[data-gate-id="check-app-light"]');
  assert(await gate1.isDisabled(), `${label}: Gate 1 must be disabled before repair`);
  assert(await gate2.isDisabled(), `${label}: Gate 2 must be disabled before repair`);

  // Wrong fix + instant retry
  await play.locator('[data-fix-id="wrong-restart-gateway"]').click();
  const wrongFeedback = play.locator('[data-fix-feedback="wrong"]');
  await wrongFeedback.waitFor({ state: "visible" });
  const feedbackText = (await wrongFeedback.textContent()) ?? "";
  assert(
    feedbackText.includes("door :8081"),
    `${label}: Wrong fix feedback should explain remaining door mismatch`
  );
  await wrongFeedback.getByRole("button", { name: "Try another fix" }).click();
  assert(
    (await wrongFeedback.count()) === 0,
    `${label}: Instant retry button should clear wrong feedback`
  );

  // Safe fix -> Verifying
  await play.locator('[data-fix-id="fix-rollback"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Expected verifying phase after safe repair`
  );

  // Pass Gate 1 only -> CANNOT resolve after only 1 gate!
  await gate1.click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Mission 1 must stay in verifying after only 1 of 2 gates`
  );
  assert(
    (await play.locator('[data-debrief="stuck-delivery-502"]').count()) === 0,
    `${label}: Debrief must not appear before both gates pass`
  );

  // Pass Gate 2 -> Resolved!
  await gate2.click();
  const debrief = play.locator('[data-debrief="stuck-delivery-502"]');
  await debrief.waitFor({ state: "visible" });
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "resolved",
    `${label}: Mission 1 should resolve after both gates pass`
  );
  assert(
    ((await debrief.textContent()) ?? "").includes("Delivery restored"),
    `${label}: Debrief should show Delivery restored badge`
  );
  assert(
    (await debrief.locator("[data-score-total]").getAttribute("data-score-total")) === "100",
    `${label}: Expected 100 pts when evidence collected, safe fix applied, and no hints used`
  );
  assert(
    (await debrief.getByRole("button", { name: "Open Ops mode" }).count()) === 1,
    `${label}: Debrief should offer Open Ops mode after Mission 1`
  );
}

async function testOpsModeAndStatePreservation(page, label) {
  const play = page.locator("#play");

  // Reset Mission 1
  await play.getByRole("button", { name: "Reset Mission 1" }).click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "alert",
    `${label}: Reset should return Mission 1 to alert`
  );
  assert(
    (await play.locator('[data-start-mission="stuck-delivery-502"]').count()) === 1,
    `${label}: Reset in Guided mode should show Help the server button again`
  );

  // Start in Guided, inspect Gateway, then switch to Ops mid-mission
  await play.locator('[data-start-mission="stuck-delivery-502"]').click();
  await play.locator('[data-room-node="gateway"]').click();

  await play.locator('[data-mode-btn="ops"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "investigating",
    `${label}: Switching Guided -> Ops must preserve investigating phase`
  );
  assert(
    ((await play.textContent()) ?? "").includes("Evidence collected (1)"),
    `${label}: Switching Guided -> Ops must preserve discovered evidence`
  );

  const input = play.locator("#ops-shell-input");
  await input.waitFor({ state: "visible" });

  // Unknown command
  await input.fill("foobar --invalid");
  await input.press("Enter");
  assert(
    ((await play.locator('[role="log"]').textContent()) ?? "").includes("not an allowlisted command"),
    `${label}: Unknown command should show helpful message`
  );

  // Help built-in + ArrowUp history
  await input.fill("help");
  await input.press("Enter");
  assert(
    ((await play.locator('[role="log"]').textContent()) ?? "").includes("Built-ins: help | clear | reset"),
    `${label}: help command should list built-ins`
  );
  await input.press("ArrowUp");
  assert(
    (await input.inputValue()) === "help",
    `${label}: ArrowUp should recall previous typed command`
  );

  // Typed inspect + typed safe fix B (:8081)
  await input.fill("docker logs api");
  await input.press("Enter");
  await input.fill("sed -i 's/8080/8081/' nginx.conf && nginx -s reload");
  await input.press("Enter");
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Typed safe fix in Ops mode should enter verifying`
  );

  // Switch Ops -> Guided mid-mission and verify state preserved
  await play.locator('[data-mode-btn="guided"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Switching Ops -> Guided must preserve verifying phase`
  );

  // Switch back to Ops and finish both gates by typing commands
  await play.locator('[data-mode-btn="ops"]').click();
  await input.fill("curl -i http://gateway/api/health");
  await input.press("Enter");
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Typing only Gate 1 in Ops mode must stay verifying`
  );

  await input.fill("curl -s http://api/healthz");
  await input.press("Enter");
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "resolved",
    `${label}: Typing Gate 2 in Ops mode should resolve Mission 1`
  );

  // Test clear & reset in Ops mode
  await assertAxeClean(page, `${label}-ops-active`);
  await input.fill("clear");
  await input.press("Enter");
  assert(
    ((await play.locator('[role="log"]').textContent()) ?? "").includes("Connected to app-01"),
    `${label}: clear command should empty terminal transcript`
  );

  // Return to Guided mode before next checks
  await play.locator('[data-mode-btn="guided"]').click();
}

async function testMissions2And3OpsTyped(page, label) {
  const play = page.locator("#play");
  await play.locator('[data-mode-btn="ops"]').click();

  // Mission 2 via typed Ops commands
  await play.locator('[data-mission-tab="disk-full-99"]').click();
  await play.getByRole("button", { name: "Reset Mission 2" }).click();
  const input = play.locator("#ops-shell-input");

  for (const cmd of [
    "df -h",
    "du -xhd1 /var",
    "logrotate -f /etc/logrotate.d/app && systemctl restart promtail",
    "df -h",
    "curl -s localhost:3100/ready",
  ]) {
    await input.fill(cmd);
    await input.press("Enter");
  }
  await play.locator('[data-debrief="disk-full-99"]').waitFor({ state: "visible" });
  assert(
    (await play.locator('[data-debrief="disk-full-99"] [data-score-total]').getAttribute("data-score-total")) === "100",
    `${label}: Mission 2 solved via Ops typed commands should award 100 pts`
  );

  // Mission 3 via typed Ops commands
  await play.locator('[data-mission-tab="oom-restart-loop"]').click();
  await play.getByRole("button", { name: "Reset Mission 3" }).click();
  for (const cmd of [
    "docker inspect api",
    "docker stats --no-stream",
    "docker update --memory 1g api",
    "curl -i http://api/healthz",
    "docker stats --no-stream",
  ]) {
    await input.fill(cmd);
    await input.press("Enter");
  }
  await play.locator('[data-debrief="oom-restart-loop"]').waitFor({ state: "visible" });
  assert(
    (await play.locator('[data-debrief="oom-restart-loop"] [data-score-total]').getAttribute("data-score-total")) === "100",
    `${label}: Mission 3 solved via Ops typed commands should award 100 pts`
  );

  await play.locator('[data-mode-btn="guided"]').click();
}

async function testMissions2And3AndCrossIsolation(page, label) {
  const play = page.locator("#play");

  // Mission 2: Storage is full
  await play.locator('[data-mission-tab="disk-full-99"]').click();
  await play.locator('[data-start-mission="disk-full-99"]').click();
  await play.locator('[data-room-node="runaway-logs"]').click();
  await play.locator('[data-room-node="log-collector"]').click();

  // Unsafe choice flagged + instant retry
  await play.locator('[data-fix-id="unsafe-delete-var"]').click();
  const unsafeFeedback = play.locator('[data-fix-feedback="unsafe"]');
  await unsafeFeedback.waitFor({ state: "visible" });
  assert(
    ((await unsafeFeedback.textContent()) ?? "").includes("Unsafe choice blocked"),
    `${label}: Deleting /var must be flagged as unsafe`
  );
  assert(
    (await play.locator("[data-disk-usage]").getAttribute("data-disk-usage")) === "99",
    `${label}: Unsafe choice must not drop disk usage`
  );

  // Safe fix -> disk drops to 38%
  await play.locator('[data-fix-id="fix-rotate-logs"]').click();
  assert(
    (await play.locator("[data-disk-usage]").getAttribute("data-disk-usage")) === "38",
    `${label}: Rotating logs should visibly drop disk meter to 38%`
  );

  // Both gates required
  await play.locator('[data-gate-id="check-free-space"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Mission 2 must stay verifying after 1/2 gates`
  );
  await play.locator('[data-gate-id="send-test-log"]').click();
  const debrief2 = play.locator('[data-debrief="disk-full-99"]');
  await debrief2.waitFor({ state: "visible" });
  assert(
    ((await debrief2.textContent()) ?? "").includes("Storage cleared"),
    `${label}: Mission 2 debrief should display Storage cleared`
  );

  // Mission 3: App keeps restarting
  await play.locator('[data-mission-tab="oom-restart-loop"]').click();
  await play.locator('[data-start-mission="oom-restart-loop"]').click();
  await play.locator('[data-room-node="app-restarting"]').click();
  await play.locator('[data-room-node="memory-headroom"]').click();

  await play.locator('[data-fix-id="wrong-restart-app"]').click();
  await play.locator('[data-fix-feedback="wrong"]').waitFor({ state: "visible" });

  await play.locator('[data-fix-id="fix-memory-limit"]').click();
  await play.locator('[data-gate-id="customer-check"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Mission 3 must stay verifying after customer check alone`
  );
  await play.locator('[data-gate-id="stability-watch"]').click();
  const debrief3 = play.locator('[data-debrief="oom-restart-loop"]');
  await debrief3.waitFor({ state: "visible", timeout: 4000 });
  assert(
    ((await debrief3.textContent()) ?? "").includes("App stabilized"),
    `${label}: Mission 3 debrief should display App stabilized`
  );

  // Cross-contamination check: start stability watch timer, switch to Mission 1 immediately
  await play.getByRole("button", { name: "Reset Mission 3" }).click();
  await play.locator('[data-start-mission="oom-restart-loop"]').click();
  await play.locator('[data-fix-id="fix-memory-limit"]').click();
  await play.locator('[data-gate-id="customer-check"]').click();
  await play.locator('[data-gate-id="stability-watch"]').click();
  await play.locator('[data-mission-tab="stuck-delivery-502"]').click();
  await page.waitForTimeout(850);

  // Mission 1 remains resolved (untouched), and switching back to Mission 3 shows it stayed in verifying!
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "resolved",
    `${label}: Mission 1 state should remain unaffected by Mission 3 switch`
  );
  await play.locator('[data-mission-tab="oom-restart-loop"]').click();
  assert(
    (await play.locator("[data-phase]").getAttribute("data-phase")) === "verifying",
    `${label}: Interrupted Mission 3 stability check must cancel cleanly on switch`
  );
}

async function testKeyboardOnly(page, label) {
  const play = page.locator("#play");
  await play.scrollIntoViewIfNeeded();

  // Keyboard activation with Enter/Space across Guided Mission 1
  const startBtn = play.locator('[data-start-mission="stuck-delivery-502"]');
  await startBtn.focus();
  await page.keyboard.press("Enter");

  for (const nodeId of ["gateway", "app"]) {
    const node = play.locator(`[data-room-node="${nodeId}"]`);
    await node.focus();
    await page.keyboard.press("Space");
  }

  const fixBtn = play.locator('[data-fix-id="fix-rollback"]');
  await fixBtn.focus();
  await page.keyboard.press("Enter");

  const g1 = play.locator('[data-gate-id="test-delivery"]');
  await g1.focus();
  await page.keyboard.press("Enter");

  const g2 = play.locator('[data-gate-id="check-app-light"]');
  await g2.focus();
  await page.keyboard.press("Space");

  await play.locator('[data-debrief="stuck-delivery-502"]').waitFor({ state: "visible" });

  // Also test ArrowRight / ArrowLeft on Ops telemetry tabs
  await play.locator('[data-mode-btn="ops"]').click();
  const metricsTab = play.locator("#telemetry-tab-metrics");
  await metricsTab.focus();
  await page.keyboard.press("ArrowRight");
  assert(
    (await play.locator("#telemetry-tab-logs").getAttribute("aria-selected")) === "true",
    `${label}: ArrowRight should move to Loki logs telemetry tab`
  );
}

async function main() {
  const { baseUrl } = parseArgs(process.argv);
  console.log(`Verifying On Call game at ${baseUrl}/#play`);

  const browser = await chromium.launch({ headless: true });
  try {
    // 1. Desktop 1440x900 Light + Normal Motion (Full Guided, Ops, Missions 1-3, Isolation, Axe)
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });

      await page.goto(`${baseUrl}/#play`, { waitUntil: "networkidle" });
      await applyTheme(page, "light");

      await assertNoOverflowAndCleanText(page, "desktop-light-initial");
      await assertAxeClean(page, "desktop-light-initial");

      await testGuidedMission1(page, "desktop-light");
      await assertAxeClean(page, "desktop-light-debrief");

      await testOpsModeAndStatePreservation(page, "desktop-light");
      await assertAxeClean(page, "desktop-light-ops");

      await testMissions2And3AndCrossIsolation(page, "desktop-light");
      await testMissions2And3OpsTyped(page, "desktop-light");
      await assertNoOverflowAndCleanText(page, "desktop-light-final");

      assert(errors.length === 0, `Desktop light runtime errors: ${errors.join(" | ")}`);
      console.log("[PASS] Desktop 1440x900 Light: Guided M1-M3, Ops mode, Repair Gating, Reset, Isolation, Axe");
      await context.close();
    }

    // 2. Desktop 1440x900 Dark + Reduced Motion + Keyboard-Only
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });

      await page.goto(`${baseUrl}/#play`, { waitUntil: "networkidle" });
      await applyTheme(page, "dark");

      await testKeyboardOnly(page, "desktop-dark-reduced");
      await assertAxeClean(page, "desktop-dark-reduced");
      await assertNoOverflowAndCleanText(page, "desktop-dark-reduced");

      assert(errors.length === 0, `Desktop dark runtime errors: ${errors.join(" | ")}`);
      console.log("[PASS] Desktop 1440x900 Dark + Reduced Motion: Keyboard-only, Axe, Zero Overflow");
      await context.close();
    }

    // 3. Mobile 375x812 Dark + Touch + Input Font Size >= 16px + Guided & Ops
    {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });

      await page.goto(`${baseUrl}/#play`, { waitUntil: "networkidle" });
      await applyTheme(page, "dark");

      await assertNoOverflowAndCleanText(page, "mobile-375-dark");
      await assertAxeClean(page, "mobile-375-dark");

      const play = page.locator("#play");
      await play.locator('[data-start-mission="stuck-delivery-502"]').tap();
      await play.locator('[data-room-node="gateway"]').tap();
      await play.locator('[data-room-node="app"]').tap();
      await play.locator('[data-fix-id="fix-rollback"]').tap();
      await play.locator('[data-gate-id="test-delivery"]').tap();
      await play.locator('[data-gate-id="check-app-light"]').tap();
      await play.locator('[data-debrief="stuck-delivery-502"]').waitFor({ state: "visible" });

      // Check Ops terminal input >= 16px on mobile
      await play.locator('[data-mode-btn="ops"]').tap();
      const inputFontSize = await play.locator("#ops-shell-input").evaluate((el) =>
        Number.parseFloat(window.getComputedStyle(el).fontSize)
      );
      assert(
        inputFontSize >= 16,
        `mobile-375: Ops input fontSize ${inputFontSize}px < 16px (iOS auto-zoom risk)`
      );

      await assertNoOverflowAndCleanText(page, "mobile-375-dark-ops");
      await assertAxeClean(page, "mobile-375-dark-ops");

      assert(errors.length === 0, `Mobile 375 runtime errors: ${errors.join(" | ")}`);
      console.log("[PASS] Mobile 375x812 Dark + Touch: Guided & Ops, 16px input, Axe, Zero Overflow");
      await context.close();
    }

    // 4. Small Phone 320x667 Light Reflow Check
    {
      const context = await browser.newContext({
        viewport: { width: 320, height: 667 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      await page.goto(`${baseUrl}/#play`, { waitUntil: "networkidle" });
      await applyTheme(page, "light");
      await assertNoOverflowAndCleanText(page, "mobile-320-light");
      console.log("[PASS] Mobile 320x667 Light: Zero Horizontal Overflow");
      await context.close();
    }

    console.log("\nALL ON-CALL GAME VERIFICATION CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("\nON-CALL GAME VERIFICATION FAILED:");
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
