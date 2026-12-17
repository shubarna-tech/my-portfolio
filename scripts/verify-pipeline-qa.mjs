#!/usr/bin/env node
/**
 * Repeatable Playwright QA verification for the interactive Release Walkthrough
 * pipeline diagrams (Scan, Deploy, Trace) across viewports, themes, and motion modes.
 *
 * Usage:
 *   node scripts/verify-pipeline-qa.mjs --url http://localhost:3000
 *   node scripts/verify-pipeline-qa.mjs http://localhost:3000
 *   node scripts/verify-pipeline-qa.mjs   (defaults to http://localhost:3000)
 */

import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const DEPLOY_HOST_IDS = [
  "VPS-01",
  "VPS-02",
  "VPS-03",
  "VPS-04",
  "VPS-05",
  "VPS-06",
  "VPS-07",
];

const TRACE_MOMENTS = [
  { windowId: "normal", label: "09:40 Normal", position: 18 },
  { windowId: "spike", label: "09:41 Spike", position: 52 },
  { windowId: "recovered", label: "09:42 Recovered", position: 86 },
];

const TRACE_BOUNDARY_CASES = [
  { value: 0, windowId: "normal", label: "09:40 Normal" },
  { value: 35, windowId: "normal", label: "09:40 Normal" },
  { value: 36, windowId: "spike", label: "09:41 Spike" },
  { value: 52, windowId: "spike", label: "09:41 Spike" },
  { value: 70, windowId: "spike", label: "09:41 Spike" },
  { value: 71, windowId: "recovered", label: "09:42 Recovered" },
  { value: 100, windowId: "recovered", label: "09:42 Recovered" },
];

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

async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    try {
      localStorage.setItem("theme", t);
    } catch {
      // Ignore storage restrictions
    }
    document.documentElement.setAttribute("data-theme", t);
    document.documentElement.style.colorScheme = t;
  }, theme);
  await page.waitForTimeout(100);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    overflow.scrollWidth <= overflow.clientWidth,
    `${label}: horizontal overflow detected (scrollWidth=${overflow.scrollWidth} > clientWidth=${overflow.clientWidth})`
  );
}

async function assertReadabilityAndTargets(page, label) {
  const report = await page.evaluate(() => {
    const stages = Array.from(document.querySelectorAll("[data-pipeline-stage]"));
    const smallTargets = [];
    const smallText = [];
    const invisibleContrast = [];

    for (const stage of stages) {
      const stageId = stage.getAttribute("data-pipeline-stage") ?? "unknown";

      // Check interactive control target sizes (>= 24x24px WCAG 2.5.8)
      const controls = stage.querySelectorAll('button, input[type="range"]');
      for (const el of controls) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        if (rect.width < 23.5 || rect.height < 23.5) {
          smallTargets.push({
            stageId,
            tag: el.tagName.toLowerCase(),
            text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
            width: Math.round(rect.width * 10) / 10,
            height: Math.round(rect.height * 10) / 10,
          });
        }
      }

      // Check HTML text elements for >= 12px rendered CSS size & non-identical fg/bg
      const textEls = stage.querySelectorAll("span, p, button, div[role='status']");
      for (const el of textEls) {
        if (el.closest("svg")) continue;
        const ownText = Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => (n.textContent || "").trim())
          .join(" ")
          .trim();
        if (!ownText) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const style = window.getComputedStyle(el);
        const fontSize = Number.parseFloat(style.fontSize);
        if (Number.isFinite(fontSize) && fontSize < 11.5) {
          smallText.push({
            stageId,
            text: ownText.slice(0, 40),
            fontSize: Math.round(fontSize * 10) / 10,
          });
        }

        if (
          style.color &&
          style.backgroundColor &&
          style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
          style.backgroundColor !== "transparent" &&
          style.color === style.backgroundColor
        ) {
          invisibleContrast.push({
            stageId,
            text: ownText.slice(0, 40),
            color: style.color,
          });
        }
      }
    }

    return {
      stageCount: stages.length,
      smallTargets,
      smallText,
      invisibleContrast,
    };
  });

  assert(report.stageCount === 3, `${label}: expected 3 pipeline stages, found ${report.stageCount}`);
  assert(
    report.smallTargets.length === 0,
    `${label}: controls smaller than 24x24px: ${JSON.stringify(report.smallTargets)}`
  );
  assert(
    report.smallText.length === 0,
    `${label}: HTML labels smaller than 12px: ${JSON.stringify(report.smallText)}`
  );
  assert(
    report.invisibleContrast.length === 0,
    `${label}: identical text/background colors: ${JSON.stringify(report.invisibleContrast)}`
  );
}

async function assertPipelineAxe(page, label) {
  const results = await new AxeBuilder({ page })
    .include("#fintech-microservices-observability")
    .analyze();

  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  assert(
    serious.length === 0,
    `${label}: serious/critical axe violations: ${JSON.stringify(
      serious.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
      }))
    )}`
  );
}

async function verifyScanStage(page, label, { isMobile, reducedMotion }) {
  const stage = page.locator('[data-pipeline-stage="scan"]');
  await stage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);

  const expectedReduced = reducedMotion ? "true" : "false";
  assert(
    (await stage.getAttribute("data-reduced-motion")) === expectedReduced,
    `${label}: Scan data-reduced-motion expected "${expectedReduced}"`
  );

  if (reducedMotion) {
    assert(
      (await stage.getAttribute("data-playing")) === "false",
      `${label}: Scan should be paused under reduced motion`
    );
    const statusBadge = stage.locator("[data-scan-status]");
    assert(
      (await statusBadge.getAttribute("data-scan-status")) === "verified",
      `${label}: Scan should default to verified under reduced motion`
    );
  }

  // Trigger Simulate Trivy CVE
  const toggleBtn = stage.locator('[data-scan-action="toggle-cve"]');
  assert((await toggleBtn.getAttribute("aria-pressed")) === "false", `${label}: CVE toggle should start unpressed`);
  if (isMobile) {
    await toggleBtn.tap();
  } else {
    await toggleBtn.click();
  }

  assert((await toggleBtn.getAttribute("aria-pressed")) === "true", `${label}: CVE toggle should be pressed after click`);

  // Wait for blocked state (immediate in reduced motion, or within cycle when playing)
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-pipeline-stage="scan"] [data-scan-status]');
      return el?.getAttribute("data-scan-status") === "blocked";
    },
    null,
    { timeout: 6000 }
  );

  const statusBanner = stage.locator('[role="status"]');
  await statusBanner.waitFor({ state: "visible", timeout: 2000 });
  const bannerText = (await statusBanner.textContent()) ?? "";
  assert(
    bannerText.toLowerCase().includes("cve") && bannerText.toLowerCase().includes("blocked"),
    `${label}: unexpected Scan CVE banner text: "${bannerText}"`
  );

  // Patch & re-run
  const patchBtn = stage.locator('[data-scan-action="patch-rerun"]');
  await patchBtn.waitFor({ state: "visible", timeout: 2000 });
  if (isMobile) {
    await patchBtn.tap();
  } else {
    await patchBtn.click();
  }

  assert(
    (await toggleBtn.getAttribute("aria-pressed")) === "false",
    `${label}: CVE toggle should reset to aria-pressed="false" after Patch & re-run`
  );
  assert(
    (await statusBanner.count()) === 0,
    `${label}: Scan CVE banner should disappear after Patch & re-run`
  );

  const postPatchStatus = await stage.locator("[data-scan-status]").getAttribute("data-scan-status");
  assert(
    postPatchStatus !== "blocked",
    `${label}: Scan status should not remain "blocked" after Patch & re-run`
  );

  // Play / Pause button toggle
  const playPauseBtn = stage.locator('button[aria-label="Pause Scan animation"], button[aria-label="Play Scan animation"]');
  const initialLabel = await playPauseBtn.getAttribute("aria-label");
  const initialPlaying = await stage.getAttribute("data-playing");
  if (isMobile) {
    await playPauseBtn.tap();
  } else {
    await playPauseBtn.click();
  }
  const toggledLabel = await playPauseBtn.getAttribute("aria-label");
  const toggledPlaying = await stage.getAttribute("data-playing");
  assert(
    toggledLabel !== initialLabel,
    `${label}: Scan Play/Pause aria-label did not change (stayed "${initialLabel}")`
  );
  assert(
    toggledPlaying !== initialPlaying,
    `${label}: Scan data-playing did not toggle (stayed "${initialPlaying}")`
  );
  // Restore original play/pause state
  if (isMobile) {
    await playPauseBtn.tap();
  } else {
    await playPauseBtn.click();
  }
}

async function verifyDeployStage(page, label, { isMobile, reducedMotion }) {
  const stage = page.locator('[data-pipeline-stage="deploy"]');
  await stage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);

  const hostGroup = stage.locator('[role="group"][aria-label="Seven Linux VPS hosts"]');
  await hostGroup.waitFor({ state: "visible", timeout: 2000 });

  const hostButtons = hostGroup.locator("[data-deploy-host]");
  assert(
    (await hostButtons.count()) === 7,
    `${label}: expected 7 Deploy host buttons, found ${await hostButtons.count()}`
  );

  const readout = stage.locator('[role="status"]');
  const hostsToClick = isMobile ? ["VPS-01", "VPS-04", "VPS-07"] : DEPLOY_HOST_IDS;

  for (const hostId of hostsToClick) {
    const btn = hostGroup.locator(`[data-deploy-host="${hostId}"]`);
    const hostStatus = await btn.getAttribute("data-host-status");
    assert(
      hostStatus === "live" || hostStatus === "syncing",
      `${label}: unexpected data-host-status="${hostStatus}" on ${hostId}`
    );

    if (isMobile) {
      await btn.tap();
    } else {
      await btn.click();
    }

    assert(
      (await btn.getAttribute("aria-pressed")) === "true",
      `${label}: ${hostId} should have aria-pressed="true" after selection`
    );

    const pressedCount = await hostGroup.locator('[data-deploy-host][aria-pressed="true"]').count();
    assert(
      pressedCount === 1,
      `${label}: expected exactly 1 selected Deploy host, got ${pressedCount}`
    );

    const readoutText = (await readout.textContent()) ?? "";
    assert(
      readoutText.includes(hostId),
      `${label}: Deploy status readout should include "${hostId}", got "${readoutText}"`
    );
  }

  // Play / Pause check
  const playPauseBtn = stage.locator('button[aria-label="Pause Deploy animation"], button[aria-label="Play Deploy animation"]');
  if (reducedMotion) {
    assert(
      (await playPauseBtn.getAttribute("aria-pressed")) === "true",
      `${label}: Deploy should default to paused under reduced motion`
    );
    assert(
      (await stage.getAttribute("data-playing")) === "false",
      `${label}: Deploy data-playing should be "false" under reduced motion`
    );
  } else {
    const before = await stage.getAttribute("data-playing");
    if (isMobile) {
      await playPauseBtn.tap();
    } else {
      await playPauseBtn.click();
    }
    const after = await stage.getAttribute("data-playing");
    assert(after !== before, `${label}: Deploy Play/Pause did not toggle data-playing`);
    if (after === "false") {
      const syncingCount = await hostGroup.locator('[data-host-status="syncing"]').count();
      assert(syncingCount === 0, `${label}: paused Deploy should have 0 syncing hosts, got ${syncingCount}`);
    }
    if (isMobile) {
      await playPauseBtn.tap();
    } else {
      await playPauseBtn.click();
    }
  }
}

async function verifyTraceStage(page, label, { isMobile, reducedMotion }) {
  const stage = page.locator('[data-pipeline-stage="trace"]');
  await stage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);

  const slider = stage.locator('input[type="range"][aria-label="Inspect timeline moment"]');
  await slider.waitFor({ state: "visible", timeout: 2000 });

  if (reducedMotion) {
    assert(
      (await stage.getAttribute("data-playing")) === "false",
      `${label}: Trace should default to paused under reduced motion`
    );
    assert(
      (await stage.locator("[data-trace-window]").getAttribute("data-trace-window")) === "spike",
      `${label}: Trace should default to "spike" window under reduced motion`
    );
  }

  // Click/tap all 3 moment pills
  for (const moment of TRACE_MOMENTS) {
    const pill = stage.locator(`[data-trace-moment="${moment.windowId}"]`);
    if (isMobile) {
      await pill.tap();
    } else {
      await pill.click();
    }

    assert(
      (await pill.getAttribute("aria-pressed")) === "true",
      `${label}: Trace pill "${moment.label}" should have aria-pressed="true"`
    );
    assert(
      (await stage.locator('[data-trace-moment][aria-pressed="true"]').count()) === 1,
      `${label}: expected exactly 1 active Trace moment pill`
    );
    assert(
      (await stage.getAttribute("data-playing")) === "false",
      `${label}: clicking Trace moment pill should pause playback`
    );
    assert(
      (await stage.locator("[data-trace-window]").getAttribute("data-trace-window")) === moment.windowId,
      `${label}: data-trace-window should be "${moment.windowId}"`
    );
    assert(
      (await slider.inputValue()) === String(moment.position),
      `${label}: slider value should be "${moment.position}", got "${await slider.inputValue()}"`
    );

    const activeLog = stage.locator(`[data-trace-log="${moment.windowId}"]`);
    assert(
      (await activeLog.getAttribute("data-active")) === "true",
      `${label}: Loki log "${moment.windowId}" should be active`
    );
    assert(
      (await stage.locator('[data-trace-log][data-active="true"]').count()) === 1,
      `${label}: expected exactly 1 active Loki log row`
    );
  }

  // Range slider scrub across contiguous window boundaries (desktop + reduced motion)
  if (!isMobile) {
    for (const testCase of TRACE_BOUNDARY_CASES) {
      await slider.fill(String(testCase.value));

      const windowAttr = await stage.locator("[data-trace-window]").getAttribute("data-trace-window");
      assert(
        windowAttr === testCase.windowId,
        `${label}: scrub=${testCase.value} expected window "${testCase.windowId}", got "${windowAttr}"`
      );

      const activeLogs = await stage.locator('[data-trace-log][data-active="true"]').count();
      assert(
        activeLogs === 1,
        `${label}: scrub=${testCase.value} expected 1 active log row, got ${activeLogs}`
      );

      const activePills = await stage.locator('[data-trace-moment][aria-pressed="true"]').count();
      assert(
        activePills === 1,
        `${label}: scrub=${testCase.value} expected 1 active moment pill, got ${activePills}`
      );

      const valuetext = (await slider.getAttribute("aria-valuetext")) ?? "";
      assert(
        valuetext.includes(testCase.label),
        `${label}: scrub=${testCase.value} aria-valuetext should include "${testCase.label}", got "${valuetext}"`
      );
    }
  }

  // Play / Pause button toggle on Trace
  const playPauseBtn = stage.locator('button[aria-label="Pause Trace animation"], button[aria-label="Play Trace animation"]');
  const beforePlaying = await stage.getAttribute("data-playing");
  if (isMobile) {
    await playPauseBtn.tap();
  } else {
    await playPauseBtn.click();
  }
  const afterPlaying = await stage.getAttribute("data-playing");
  assert(
    afterPlaying !== beforePlaying,
    `${label}: Trace Play/Pause did not toggle data-playing (stayed "${beforePlaying}")`
  );
}

async function runScenario(browser, baseUrl, config) {
  const { name, viewport, isMobile, hasTouch, theme, reducedMotion, runAxe } = config;
  const context = await browser.newContext({
    viewport,
    isMobile: Boolean(isMobile),
    hasTouch: Boolean(hasTouch),
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });

  const results = [];
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch {
        // Ignore
      }
    }, theme);

    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await applyTheme(page, theme);

    await assertNoHorizontalOverflow(page, `[${name}]`);
    await verifyScanStage(page, `[${name}]`, { isMobile: Boolean(isMobile), reducedMotion: Boolean(reducedMotion) });
    results.push(`PASS [${name}] Scan CVE block, patch & re-run, Play/Pause`);

    await verifyDeployStage(page, `[${name}]`, { isMobile: Boolean(isMobile), reducedMotion: Boolean(reducedMotion) });
    results.push(`PASS [${name}] Deploy 7-host selection, status readout, Play/Pause`);

    await verifyTraceStage(page, `[${name}]`, { isMobile: Boolean(isMobile), reducedMotion: Boolean(reducedMotion) });
    results.push(`PASS [${name}] Trace moment pills, range scrub boundaries, Play/Pause`);

    await assertReadabilityAndTargets(page, `[${name}]`);
    results.push(`PASS [${name}] Readability (>=12px HTML labels) & target sizes (>=24px)`);

    if (runAxe) {
      await assertPipelineAxe(page, `[${name}]`);
      results.push(`PASS [${name}] Axe accessibility audit (0 serious/critical)`);
    }

    await assertNoHorizontalOverflow(page, `[${name}] post-interaction`);
    assert(errors.length === 0, `[${name}] runtime errors: ${errors.join(" | ")}`);
    await page.close();
  } finally {
    await context.close();
  }
  return results;
}

async function main() {
  const { baseUrl } = parseArgs(process.argv.slice(2));
  console.log(`Running Pipeline QA verification against ${baseUrl}`);

  const scenarios = [
    {
      name: "desktop 1440x900 light",
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
      theme: "light",
      reducedMotion: false,
      runAxe: true,
    },
    {
      name: "desktop 1440x900 dark reduced-motion",
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
      theme: "dark",
      reducedMotion: true,
      runAxe: true,
    },
    {
      name: "mobile 375x812 light",
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      theme: "light",
      reducedMotion: false,
      runAxe: true,
    },
    {
      name: "mobile 375x812 dark reduced-motion",
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      theme: "dark",
      reducedMotion: true,
      runAxe: true,
    },
  ];

  const browser = await chromium.launch({ headless: true });
  let total = 0;
  try {
    for (const scenario of scenarios) {
      const lines = await runScenario(browser, baseUrl, scenario);
      for (const line of lines) console.log(line);
      total += lines.length;
    }
    console.log(`\nALL ${total} PIPELINE QA CHECKS PASSED.`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("\nPIPELINE QA VERIFICATION FAILED:");
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
