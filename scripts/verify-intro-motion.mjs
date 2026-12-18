import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    const page = await browser.newPage({ viewport, reducedMotion: "no-preference" });
    await page.goto(process.argv[2] ?? "http://localhost:3000", { waitUntil: "networkidle" });
    const stage = page.locator("#intro-film-stage");
    const metrics = await stage.evaluate(async (element) => {
      const runway = element.closest("[data-reduced]");
      const rect = runway.getBoundingClientRect();
      const start = rect.top + scrollY;
      const distance = rect.height - innerHeight;
      const titles = [...element.querySelectorAll('[class*="copyItem"]')];
      const visuals = [...element.querySelectorAll('[class*="visualItem"], [data-incident-panel]')];
      const visible = (nodes) => nodes.flatMap((node, i) => Number(getComputedStyle(node).opacity) > 0 ? [i] : []);
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const cuts = [0.215, 0.365, 0.515, 0.665];
      const sweep = cuts.flatMap(cut => [-0.017, -0.004, 0, 0.004, 0.017].map(delta => cut + delta));
      const seen = new Set();
      const times = [];
      for (const progress of [0, ...sweep, 0.74, ...sweep.reverse(), 0, 0.74, 0]) {
        scrollTo({ top: start + distance * progress, behavior: "instant" });
        for (let i = 0; i < 3; i++) {
          times.push(await frame());
          const text = visible(titles);
          const art = visible(visuals);
          if (text.length !== 1 || art.length !== 1 || text[0] !== art[0]) {
            throw new Error(JSON.stringify({ progress, text, art }));
          }
          seen.add(text[0]);
        }
      }
      const intervals = times.slice(1).map((t, i) => t - times[i]).sort((a,b) => a-b);
      return { seen: seen.size, samples: intervals.length, p95: intervals[Math.floor(intervals.length * 0.95)] };
    });
    console.log(viewport.width, metrics);
    assert.equal(metrics.seen, 5);
    const pacing = await page.evaluate(async () => {
      const sections = ["work", "about", "play", "contact"];
      const results = [];
      for (const id of sections) {
        const target = document.getElementById(id);
        if (!target) throw new Error("Missing section " + id);
        target.scrollIntoView({ behavior: "instant" });
        const origin = scrollY;
        const direction = origin + innerHeight + 200 < document.documentElement.scrollHeight ? 1 : -1;
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        await frame();
        await frame();
        let last = await frame();
        const samples = [];
        for (let i = 1; i <= 60; i++) {
          scrollTo({ top: origin + direction * (30 - Math.abs(i - 30)) * 6, behavior: "instant" });
          const now = await frame();
          samples.push(now - last);
          last = now;
        }
        samples.sort((a, b) => a - b);
        results.push({ id, median: samples[29].toFixed(1), p95: samples[56].toFixed(1) });
      }
      return results;
    });
    console.table(pacing);
    await page.close();
  }
} finally {
  await browser.close();
}
