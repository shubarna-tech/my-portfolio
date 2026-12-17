#!/usr/bin/env node
/**
 * Repeatable Playwright verification for Work case-study & Toolkit navigation.
 *
 * Usage:
 *   node scripts/verify-work-navigation.mjs --url http://localhost:3000
 *   node scripts/verify-work-navigation.mjs http://localhost:3000
 *   node scripts/verify-work-navigation.mjs   (defaults to http://localhost:3000)
 */

import { chromium } from "playwright";

const CASE_IDS = [
  "gated-gitlab-cicd-dotnet",
  "aws-iac-iam-security",
  "network-security-platform-services",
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

async function waitForScrollAndLayoutSettle(page, timeoutMs = 1500) {
  const start = Date.now();
  let lastY = await page.evaluate(() => Math.round(window.scrollY));
  let stableCount = 0;
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(80);
    const currentY = await page.evaluate(() => Math.round(window.scrollY));
    if (Math.abs(currentY - lastY) <= 1) {
      stableCount += 1;
      if (stableCount >= 3) return;
    } else {
      stableCount = 0;
      lastY = currentY;
    }
  }
}

async function getWorkState(page) {
  return page.evaluate((caseIds) => {
    const triggers = caseIds.map((id) => {
      const item = document.getElementById(id);
      const trigger = item?.querySelector('[data-slot="accordion-trigger"]');
      return {
        id,
        found: Boolean(item && trigger),
        ariaExpanded: trigger?.getAttribute("aria-expanded") ?? null,
      };
    });
    const expandedCount = document.querySelectorAll(
      '.case-files [data-slot="accordion-trigger"][aria-expanded="true"]'
    ).length;
    return {
      hash: window.location.hash,
      expandedCount,
      triggers,
    };
  }, CASE_IDS);
}

async function assertWorkState(page, expectedHash, expectedOpenId, label) {
  await page.waitForFunction(
    ({ hash, openId }) => {
      if (window.location.hash !== hash) return false;
      const expanded = document.querySelectorAll(
        '.case-files [data-slot="accordion-trigger"][aria-expanded="true"]'
      );
      if (openId) {
        if (expanded.length !== 1) return false;
        const trigger = document.querySelector(
          `#${CSS.escape(openId)} [data-slot="accordion-trigger"]`
        );
        return trigger?.getAttribute("aria-expanded") === "true";
      }
      return expanded.length === 0;
    },
    { hash: expectedHash, openId: expectedOpenId },
    { timeout: 5000 }
  ).catch(() => {
    // Fall through to detailed assertion below for clear error reporting.
  });

  const state = await getWorkState(page);
  assert(
    state.hash === expectedHash,
    `${label}: expected hash "${expectedHash}", got "${state.hash}"`
  );

  const expectedCount = expectedOpenId ? 1 : 0;
  assert(
    state.expandedCount === expectedCount,
    `${label}: expected ${expectedCount} expanded case(s), got ${state.expandedCount}`
  );

  for (const t of state.triggers) {
    assert(t.found, `${label}: missing trigger for #${t.id}`);
    const expectedExpanded = t.id === expectedOpenId ? "true" : "false";
    assert(
      t.ariaExpanded === expectedExpanded,
      `${label}: expected #${t.id} aria-expanded="${expectedExpanded}", got "${t.ariaExpanded}"`
    );
  }
}

async function assertReloadAtTop(page, label) {
  const expected = new URL(page.url());
  expected.hash = "";
  await page.reload({ waitUntil: "networkidle" });
  await waitForScrollAndLayoutSettle(page);
  await assertWorkState(page, "", "", label);
  assert(page.url() === expected.href, `${label}: unexpected URL ${page.url()}`);
  const y = await page.evaluate(() => window.scrollY);
  assert(y === 0, `${label}: expected page top, got scrollY=${y}`);
}

async function assertDestinationUnobscured(page, caseId, label) {
  await waitForScrollAndLayoutSettle(page);

  const metrics = await page.evaluate((id) => {
    const header = document.querySelector("header.mast") ?? document.querySelector("header");
    const headerRect = header ? header.getBoundingClientRect() : { bottom: 0, top: 0, height: 0 };
    const item = document.getElementById(id);
    const trigger = item?.querySelector('[data-slot="accordion-trigger"]');
    if (!item || !trigger) {
      return { ok: false, reason: `Element #${id} or trigger not found` };
    }
    const triggerRect = trigger.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const visibleTop = Math.max(triggerRect.top, headerRect.bottom + 2);
    const visibleBottom = Math.min(triggerRect.bottom, viewportHeight - 2);
    const probeX = Math.min(
      Math.max(triggerRect.left + triggerRect.width / 2, 1),
      viewportWidth - 1
    );
    const probeY =
      visibleBottom > visibleTop
        ? visibleTop + (visibleBottom - visibleTop) / 2
        : triggerRect.top + triggerRect.height / 2;

    const hitEl = document.elementFromPoint(probeX, probeY);
    const hitInsideHeader = Boolean(header && hitEl && header.contains(hitEl));
    const hitInsideTrigger = Boolean(hitEl && (trigger === hitEl || trigger.contains(hitEl)));

    return {
      ok: true,
      headerBottom: Math.round(headerRect.bottom * 10) / 10,
      triggerTop: Math.round(triggerRect.top * 10) / 10,
      triggerBottom: Math.round(triggerRect.bottom * 10) / 10,
      itemTop: Math.round(itemRect.top * 10) / 10,
      viewportHeight,
      hitInsideHeader,
      hitInsideTrigger,
      hitTag: hitEl ? `${hitEl.tagName.toLowerCase()}${hitEl.className ? "." + String(hitEl.className).trim().split(/\s+/).slice(0, 2).join(".") : ""}` : "null",
    };
  }, caseId);

  assert(metrics.ok, `${label}: ${metrics.reason}`);
  assert(
    metrics.triggerTop >= metrics.headerBottom - 1,
    `${label}: #${caseId} trigger top (${metrics.triggerTop}px) is obscured behind sticky header (bottom ${metrics.headerBottom}px)`
  );
  assert(
    metrics.triggerTop < metrics.viewportHeight && metrics.triggerBottom > metrics.headerBottom,
    `${label}: #${caseId} trigger is outside visible viewport (top=${metrics.triggerTop}, bottom=${metrics.triggerBottom}, vh=${metrics.viewportHeight})`
  );
  assert(
    !metrics.hitInsideHeader && metrics.hitInsideTrigger,
    `${label}: #${caseId} trigger hit-test failed (hitInsideHeader=${metrics.hitInsideHeader}, hitInsideTrigger=${metrics.hitInsideTrigger}, hit=${metrics.hitTag})`
  );
}

async function runDirectLoads(context, baseUrl, modeLabel) {
  const results = [];
  for (const caseId of CASE_IDS) {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    const label = `[${modeLabel}] direct load #${caseId}`;
    await page.goto(`${baseUrl}/#${caseId}`, { waitUntil: "networkidle" });
    await assertWorkState(page, `#${caseId}`, caseId, label);
    await assertDestinationUnobscured(page, caseId, label);
    assert(errors.length === 0, `${label}: runtime errors: ${errors.join(" | ")}`);

    results.push(`PASS ${label}`);
    await page.close();
  }
  return results;
}

async function assertTabSelected(page, tabLocator, label) {
  const handle = await tabLocator.elementHandle();
  if (handle) {
    await page
      .waitForFunction(
        (el) => el.getAttribute("aria-selected") === "true",
        handle,
        { timeout: 2000 }
      )
      .catch(() => {});
    await handle.dispose();
  }
  const actual = await tabLocator.getAttribute("aria-selected");
  if (actual !== "true") {
    const debug = await page.evaluate(() => {
      const selected = document.querySelector('#toolkit [role="tab"][aria-selected="true"]');
      const active = document.activeElement;
      return {
        selectedText: selected?.textContent?.trim() ?? null,
        activeTag: active?.tagName ?? null,
        activeText: active?.textContent?.trim()?.slice(0, 60) ?? null,
      };
    });
    assert(
      false,
      `${label}: expected aria-selected="true", got "${actual}" (debug: ${JSON.stringify(debug)})`
    );
  }
}

async function runDesktopFlows(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  try {
    results.push(...(await runDirectLoads(context, baseUrl, "desktop 1440x900")));

    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Start at #work (all collapsed)
    await page.goto(`${baseUrl}/#work`, { waitUntil: "networkidle" });
    await assertWorkState(page, "#work", "", "[desktop] initial #work");

    // 2. Desktop Toolkit arrow navigation + pointer activation -> #gated-gitlab-cicd-dotnet
    const toolkit = page.locator("#toolkit");
    await toolkit.scrollIntoViewIfNeeded();
    await waitForScrollAndLayoutSettle(page);

    const tabs = toolkit.locator('[role="tab"]');
    assert((await tabs.count()) === 6, "[desktop] expected 6 Toolkit tabs");

    const cicdTab = tabs.filter({ hasText: "What should stop a release?" });
    await cicdTab.focus();
    await assertTabSelected(page, cicdTab, "[desktop] CI/CD tab initially active");

    // ArrowDown moves to Containers tab
    await page.keyboard.press("ArrowDown");
    const containersTab = tabs.filter({ hasText: "How does the app get packaged?" });
    await assertTabSelected(page, containersTab, "[desktop] ArrowDown should activate Containers tab");

    // ArrowDown to Monitoring tab, then ArrowDown to Security tab
    await page.keyboard.press("ArrowDown");
    const monitoringTab = tabs.filter({ hasText: "Is it the app or the host?" });
    await assertTabSelected(page, monitoringTab, "[desktop] ArrowDown should activate Monitoring tab");

    await page.keyboard.press("ArrowDown");
    const securityTab = tabs.filter({ hasText: "Who can reach the service?" });
    await assertTabSelected(page, securityTab, "[desktop] ArrowDown should activate Security tab");

    // ArrowUp moves back to Monitoring tab
    await page.keyboard.press("ArrowUp");
    await assertTabSelected(page, monitoringTab, "[desktop] ArrowUp should activate Monitoring tab");
    results.push("PASS [desktop 1440x900] Toolkit vertical tabs ArrowDown/ArrowUp navigation");

    // Pointer click back to CI/CD tab and activate its case link via pointer
    await cicdTab.click();
    await assertTabSelected(page, cicdTab, "[desktop] pointer click should activate CI/CD tab");

    const releaseLink = toolkit.locator('a[href="#gated-gitlab-cicd-dotnet"]').first();
    await releaseLink.click();
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[desktop] Toolkit pointer link -> #gated-gitlab-cicd-dotnet"
    );
    await assertDestinationUnobscured(
      page,
      "gated-gitlab-cicd-dotnet",
      "[desktop] Toolkit pointer link -> #gated-gitlab-cicd-dotnet"
    );
    results.push("PASS [desktop 1440x900] Toolkit pointer activation -> #gated-gitlab-cicd-dotnet");

    // 3. Browser Back -> #work (restores collapsed state)
    await page.goBack();
    await assertWorkState(page, "#work", "", "[desktop] Browser Back -> #work");
    await waitForScrollAndLayoutSettle(page);
    results.push("PASS [desktop 1440x900] Browser Back to #work restores collapsed state");

    // 4. Browser Forward -> reopens #gated-gitlab-cicd-dotnet
    await page.goForward();
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[desktop] Browser Forward -> #gated-gitlab-cicd-dotnet"
    );
    await assertDestinationUnobscured(
      page,
      "gated-gitlab-cicd-dotnet",
      "[desktop] Browser Forward -> #gated-gitlab-cicd-dotnet"
    );
    results.push("PASS [desktop 1440x900] Browser Forward reopens #gated-gitlab-cicd-dotnet");

    // 5. Manual close via pointer & reload -> stays closed
    const dotnetTrigger = page.locator('#gated-gitlab-cicd-dotnet [data-slot="accordion-trigger"]');
    await dotnetTrigger.click();
    await assertWorkState(page, "#work", "", "[desktop] manual close via pointer");

    await assertReloadAtTop(page, "[desktop] reload after manual close");
    results.push("PASS [desktop 1440x900] manual close and reload stays closed");

    await dotnetTrigger.click();
    await assertWorkState(page, "#gated-gitlab-cicd-dotnet", "gated-gitlab-cicd-dotnet", "[desktop] open before reload");
    await assertReloadAtTop(page, "[desktop] reload with open case");
    results.push("PASS [desktop 1440x900] reload closes open case and returns to top");

    await toolkit.scrollIntoViewIfNeeded();
    await containersTab.click();
    await assertReloadAtTop(page, "[desktop] reload from Toolkit without a hash");
    results.push("PASS [desktop 1440x900] reload from Toolkit returns to top");

    // 6. Toolkit activation via keyboard Enter -> #aws-iac-iam-security
    await toolkit.scrollIntoViewIfNeeded();
    await waitForScrollAndLayoutSettle(page);
    const cloudTab = tabs.filter({ hasText: "Where does the service run?" });
    await cloudTab.click();
    const awsLink = toolkit.locator('a[href="#aws-iac-iam-security"]').first();
    await awsLink.focus();
    await page.keyboard.press("Enter");
    await assertWorkState(
      page,
      "#aws-iac-iam-security",
      "aws-iac-iam-security",
      "[desktop] Toolkit Enter -> #aws-iac-iam-security"
    );
    await assertDestinationUnobscured(
      page,
      "aws-iac-iam-security",
      "[desktop] Toolkit Enter -> #aws-iac-iam-security"
    );
    results.push("PASS [desktop 1440x900] Toolkit Enter activation -> #aws-iac-iam-security");

    // 6b. Switch from an earlier open case (#gated-gitlab-cicd-dotnet) to a later case (#network-security-platform-services) via Toolkit
    const firstTriggerDesktop = page.locator(
      '#gated-gitlab-cicd-dotnet [data-slot="accordion-trigger"]'
    );
    await firstTriggerDesktop.click();
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[desktop] open case 1 before switching via Toolkit"
    );
    await toolkit.scrollIntoViewIfNeeded();
    await waitForScrollAndLayoutSettle(page);
    await securityTab.click();
    await assertTabSelected(page, securityTab, "[desktop] select Security tab");
    const networkLinkDesktop = toolkit
      .locator('a[href="#network-security-platform-services"]')
      .first();
    await networkLinkDesktop.click();
    await assertWorkState(
      page,
      "#network-security-platform-services",
      "network-security-platform-services",
      "[desktop] Toolkit switch case 1 -> case 3"
    );
    await assertDestinationUnobscured(
      page,
      "network-security-platform-services",
      "[desktop] Toolkit switch case 1 -> case 3"
    );
    results.push("PASS [desktop 1440x900] Toolkit switch from open case 1 -> case 3 stays unobscured");

    // 7. Accordion keyboard controls: Enter, Space, ArrowDown, ArrowUp
    const awsTrigger = page.locator('#aws-iac-iam-security [data-slot="accordion-trigger"]');
    await awsTrigger.click();
    await assertWorkState(
      page,
      "#aws-iac-iam-security",
      "aws-iac-iam-security",
      "[desktop] open #aws-iac-iam-security before keyboard checks"
    );
    await awsTrigger.focus();
    // Space closes open case
    await page.keyboard.press("Space");
    await assertWorkState(page, "#work", "", "[desktop] Space closes open case");

    // ArrowUp moves focus to first case (#gated-gitlab-cicd-dotnet), Enter opens it
    await page.keyboard.press("ArrowUp");
    const focusedAfterUp = await page.evaluate(
      () => document.activeElement?.closest('[data-slot="accordion-item"]')?.id ?? null
    );
    assert(
      focusedAfterUp === "gated-gitlab-cicd-dotnet",
      `[desktop] ArrowUp should focus #gated-gitlab-cicd-dotnet, got ${focusedAfterUp}`
    );
    await page.keyboard.press("Enter");
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[desktop] Enter opens #gated-gitlab-cicd-dotnet"
    );

    // ArrowDown twice moves to #network-security-platform-services, Space opens it
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    const focusedAfterDown = await page.evaluate(
      () => document.activeElement?.closest('[data-slot="accordion-item"]')?.id ?? null
    );
    assert(
      focusedAfterDown === "network-security-platform-services",
      `[desktop] ArrowDown should focus #network-security-platform-services, got ${focusedAfterDown}`
    );
    await page.keyboard.press("Space");
    await assertWorkState(
      page,
      "#network-security-platform-services",
      "network-security-platform-services",
      "[desktop] Space opens #network-security-platform-services"
    );
    results.push("PASS [desktop 1440x900] accordion Enter, Space, ArrowDown, ArrowUp");

    assert(errors.length === 0, `[desktop] runtime errors: ${errors.join(" | ")}`);
    await page.close();
  } finally {
    await context.close();
  }
  return results;
}

async function runMobileFlows(browser, baseUrl) {
  const results = [];
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });

  try {
    results.push(...(await runDirectLoads(context, baseUrl, "mobile 375x812")));

    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Start at #work (all collapsed)
    await page.goto(`${baseUrl}/#work`, { waitUntil: "networkidle" });
    await assertWorkState(page, "#work", "", "[mobile] initial #work");

    // 2. Mobile Toolkit real touch (.tap()) -> open Security question -> tap case link
    const toolkit = page.locator("#toolkit");
    await toolkit.scrollIntoViewIfNeeded();
    await waitForScrollAndLayoutSettle(page);

    assert(
      (await toolkit.locator('[role="tablist"]').count()) === 0,
      "[mobile] Toolkit should render Accordion, not desktop tabs"
    );

    const securityTrigger = toolkit
      .locator('[data-slot="accordion-trigger"]')
      .filter({ hasText: "Who can reach the service?" });
    await securityTrigger.scrollIntoViewIfNeeded();
    await securityTrigger.tap();
    assert(
      (await securityTrigger.getAttribute("aria-expanded")) === "true",
      "[mobile] tapping Security question should expand it"
    );

    const networkLink = toolkit.locator('a[href="#network-security-platform-services"]');
    await networkLink.scrollIntoViewIfNeeded();
    await networkLink.tap();
    await assertWorkState(
      page,
      "#network-security-platform-services",
      "network-security-platform-services",
      "[mobile] Toolkit tap -> #network-security-platform-services"
    );
    await assertDestinationUnobscured(
      page,
      "network-security-platform-services",
      "[mobile] Toolkit tap -> #network-security-platform-services"
    );
    results.push("PASS [mobile 375x812] Toolkit real touch tap -> #network-security-platform-services");

    // 3. Browser Back -> #work (restores collapsed state)
    await page.goBack();
    await assertWorkState(page, "#work", "", "[mobile] Browser Back -> #work");
    await waitForScrollAndLayoutSettle(page);
    results.push("PASS [mobile 375x812] Browser Back to #work restores collapsed state");

    // 4. Browser Forward -> reopens #network-security-platform-services
    await page.goForward();
    await assertWorkState(
      page,
      "#network-security-platform-services",
      "network-security-platform-services",
      "[mobile] Browser Forward -> #network-security-platform-services"
    );
    await assertDestinationUnobscured(
      page,
      "network-security-platform-services",
      "[mobile] Browser Forward -> #network-security-platform-services"
    );
    results.push("PASS [mobile 375x812] Browser Forward reopens #network-security-platform-services");

    // 5. Manual close via real touch (.tap()) & reload -> stays closed
    const networkTrigger = page.locator(
      '#network-security-platform-services [data-slot="accordion-trigger"]'
    );
    await networkTrigger.tap();
    await assertWorkState(page, "#work", "", "[mobile] manual close via tap");

    await assertReloadAtTop(page, "[mobile] reload after manual close");
    results.push("PASS [mobile 375x812] manual close via tap and reload stays closed");

    await networkTrigger.tap();
    await assertWorkState(page, "#network-security-platform-services", "network-security-platform-services", "[mobile] open before reload");
    await assertReloadAtTop(page, "[mobile] reload with open case");
    results.push("PASS [mobile 375x812] reload closes open case and returns to top");

    // 6. Keyboard interactions on mobile accordion triggers (Enter, Space, ArrowDown, ArrowUp)
    const firstTrigger = page.locator('#gated-gitlab-cicd-dotnet [data-slot="accordion-trigger"]');
    await firstTrigger.scrollIntoViewIfNeeded();
    await firstTrigger.focus();
    await page.keyboard.press("Enter");
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[mobile] Enter opens #gated-gitlab-cicd-dotnet"
    );

    await page.keyboard.press("ArrowDown");
    const focusedSecond = await page.evaluate(
      () => document.activeElement?.closest('[data-slot="accordion-item"]')?.id ?? null
    );
    assert(
      focusedSecond === "aws-iac-iam-security",
      `[mobile] ArrowDown should focus #aws-iac-iam-security, got ${focusedSecond}`
    );
    await page.keyboard.press("Space");
    await assertWorkState(
      page,
      "#aws-iac-iam-security",
      "aws-iac-iam-security",
      "[mobile] Space opens #aws-iac-iam-security"
    );

    await page.keyboard.press("Space");
    await assertWorkState(page, "#work", "", "[mobile] Space closes #aws-iac-iam-security");

    await page.keyboard.press("ArrowUp");
    const focusedFirst = await page.evaluate(
      () => document.activeElement?.closest('[data-slot="accordion-item"]')?.id ?? null
    );
    assert(
      focusedFirst === "gated-gitlab-cicd-dotnet",
      `[mobile] ArrowUp should focus #gated-gitlab-cicd-dotnet, got ${focusedFirst}`
    );
    results.push("PASS [mobile 375x812] accordion Enter, Space, ArrowDown, ArrowUp");

    // 7. Switch from an earlier open case (#gated-gitlab-cicd-dotnet) to a later case (#network-security-platform-services) via Toolkit tap
    await firstTrigger.tap();
    await assertWorkState(
      page,
      "#gated-gitlab-cicd-dotnet",
      "gated-gitlab-cicd-dotnet",
      "[mobile] open case 1 before switching via Toolkit"
    );
    await toolkit.scrollIntoViewIfNeeded();
    await waitForScrollAndLayoutSettle(page);
    if ((await securityTrigger.getAttribute("aria-expanded")) !== "true") {
      await securityTrigger.scrollIntoViewIfNeeded();
      await securityTrigger.tap();
    }
    await networkLink.scrollIntoViewIfNeeded();
    await networkLink.tap();
    await assertWorkState(
      page,
      "#network-security-platform-services",
      "network-security-platform-services",
      "[mobile] Toolkit tap switch case 1 -> case 3"
    );
    await assertDestinationUnobscured(
      page,
      "network-security-platform-services",
      "[mobile] Toolkit tap switch case 1 -> case 3"
    );
    results.push("PASS [mobile 375x812] Toolkit switch from open case 1 -> case 3 stays unobscured");

    assert(errors.length === 0, `[mobile] runtime errors: ${errors.join(" | ")}`);
    await page.close();
  } finally {
    await context.close();
  }
  return results;
}

async function main() {
  const { baseUrl } = parseArgs(process.argv.slice(2));
  console.log(`Running Work & Toolkit navigation verification against ${baseUrl}`);

  const browser = await chromium.launch({ headless: true });
  try {
    const desktopResults = await runDesktopFlows(browser, baseUrl);
    for (const line of desktopResults) console.log(line);

    const mobileResults = await runMobileFlows(browser, baseUrl);
    for (const line of mobileResults) console.log(line);

    const total = desktopResults.length + mobileResults.length;
    console.log(`\nALL ${total} NAVIGATION CHECKS PASSED.`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("\nNAVIGATION VERIFICATION FAILED:");
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
