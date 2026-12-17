#!/usr/bin/env node
/**
 * Zero-Error Production Portfolio Verification Script (Playwright)
 *
 * Checks every specified route across mobile (375x812) and desktop (1440x900) for:
 *   1. Zero console.error messages
 *   2. Zero uncaught pageerror exceptions
 *   3. Zero failed requests or HTTP >= 400 responses
 *   4. Zero broken images (img.complete && img.naturalWidth === 0)
 *   5. Zero horizontal overflow (scrollWidth <= clientWidth)
 *   6. Optional WCAG 2.2 AA scan if @axe-core/playwright is installed
 *
 * Usage:
 *   node verify-portfolio.mjs --url http://localhost:4321 --routes /,/projects,/contact
 */

import process from "node:process";

function parseArgs(argv) {
  const out = { url: "http://localhost:3000", routes: ["/"] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--url" && argv[i + 1]) out.url = argv[++i].replace(/\/+$/, "");
    else if (argv[i] === "--routes" && argv[i + 1]) {
      out.routes = argv[++i].split(",").map((r) => (r.startsWith("/") ? r : `/${r}`));
    }
  }
  return out;
}

const { url: baseUrl, routes } = parseArgs(process.argv);

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("ERROR: 'playwright' is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

let AxeBuilder = null;
try {
  ({ default: AxeBuilder } = await import("@axe-core/playwright"));
} catch {
  console.log("[INFO] @axe-core/playwright not installed; skipping automated WCAG 2.2 AA DOM scan.");
}

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 812 },
];

const browser = await chromium.launch();
let totalFailures = 0;

try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    for (const route of routes) {
      const target = `${baseUrl}${route}`;
      const consoleErrors = [];
      const pageErrors = [];
      const failedRequests = [];
      const badResponses = [];

      const onConsole = (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      };
      const onPageError = (err) => pageErrors.push(String(err));
      const onReqFailed = (req) => failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || "failed"})`);
      const onResponse = (res) => {
        if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
      };

      page.on("console", onConsole);
      page.on("pageerror", onPageError);
      page.on("requestfailed", onReqFailed);
      page.on("response", onResponse);

      console.log(`\n=== [${vp.name} ${vp.width}x${vp.height}] ${target} ===`);
      await page.goto(target, { waitUntil: "networkidle", timeout: 30000 });

      const domAudit = await page.evaluate(() => {
        const brokenImages = Array.from(document.querySelectorAll("img"))
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.currentSrc || img.getAttribute("src") || "<no-src>");

        const doc = document.documentElement;
        const overflowPx = doc.scrollWidth - doc.clientWidth;
        const offenders = [];
        if (overflowPx > 0) {
          for (const el of document.querySelectorAll("*")) {
            const rect = el.getBoundingClientRect();
            if (rect.right > doc.clientWidth + 1) {
              offenders.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""} (right=${Math.round(rect.right)}px)`);
              if (offenders.length >= 5) break;
            }
          }
        }
        return { brokenImages, overflowPx, offenders };
      });

      let axeViolations = [];
      if (AxeBuilder) {
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        axeViolations = results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
      }

      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("requestfailed", onReqFailed);
      page.off("response", onResponse);

      const checks = [
        ["console.error", consoleErrors],
        ["pageerror", pageErrors],
        ["requestfailed", failedRequests],
        ["HTTP >= 400", badResponses],
        ["broken images", domAudit.brokenImages],
        ["horizontal overflow", domAudit.overflowPx > 0 ? [`overflow=${domAudit.overflowPx}px`, ...domAudit.offenders] : []],
        ["WCAG 2.2 AA (critical/serious)", axeViolations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`)],
      ];

      for (const [label, errs] of checks) {
        if (errs.length === 0) {
          console.log(`  [PASS] ${label}`);
        } else {
          totalFailures += errs.length;
          console.error(`  [FAIL] ${label}:`);
          for (const e of errs) console.error(`         - ${e}`);
        }
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(`\n=== Verification Complete: ${totalFailures} total issue(s) ===`);
process.exit(totalFailures > 0 ? 1 : 0);
