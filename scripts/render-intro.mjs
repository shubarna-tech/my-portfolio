// Serve the portfolio first, then run node scripts/render-intro.mjs [URL].
// Chromium and FFmpeg must be available. Set FFMPEG to override its executable.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const width = 1920;
const height = 1080;
const rate = 30;
const duration = 18;
const url = process.argv[2] ?? "http://127.0.0.1:3000";
const output = process.argv[3] ?? "public/devops-intro.mp4";

async function soundtrack(directory) {
  const sampleRate = 48000;
  const frames = sampleRate * duration;
  const audio = Buffer.alloc(44 + frames * 2);
  audio.write("RIFF");
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(sampleRate, 24);
  audio.writeUInt32LE(sampleRate * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(frames * 2, 40);
  const notes = [
    [0, 294, 0.11], [0.72, 440, 0.10], [1.46, 587.33, 0.09],
    [2.35, 146.83, 0.10], [2.72, 440, 0.07], [3.09, 587.33, 0.06],
    [3.49, 739.99, 0.05], [4.02, 196, 0.09],
    [4.62, 246.94, 0.09], [5.32, 369.99, 0.065], [6.06, 493.88, 0.06], [6.80, 587.33, 0.064],
    [7.56, 220, 0.09], [8.09, 440, 0.058], [8.82, 554.37, 0.055], [9.56, 659.25, 0.061],
    [10.03, 196, 0.085], [10.78, 392, 0.065], [11.52, 493.88, 0.055], [12.26, 587.33, 0.058],
    [12.76, 220, 0.10], [13.0, 440, 0.065], [13.31, 554.37, 0.056], [13.66, 659.25, 0.053],
    [14.44, 146.83, 0.11], [14.54, 369.99, 0.061], [14.66, 440, 0.068],
    [14.78, 587.33, 0.064], [14.92, 739.99, 0.049],
  ];
  for (let sample = 0; sample < frames; sample++) {
    const time = sample / sampleRate;
    let amplitude = 0;
    for (const [start, frequency, level] of notes) {
      const age = time - start;
      if (age < 0 || age > 2.3) continue;
      const phase = 2 * Math.PI * frequency * age;
      const envelope = (1 - Math.exp(-age * 110)) * Math.exp(-age * (frequency < 265 ? 3.2 : 5.5));
      amplitude += level * envelope * (Math.sin(phase) + 0.22 * Math.sin(phase * 2) + 0.08 * Math.sin(phase * 3));
    }
    audio.writeInt16LE(Math.round(amplitude * 28000 * Math.min(1, duration - time)), 44 + sample * 2);
  }
  const path = join(directory, "intro-score.wav");
  await writeFile(path, audio);
  return path;
}

const workspace = await mkdtemp(join(tmpdir(), "devops-intro-"));
const score = await soundtrack(workspace);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => {
    const NativeObserver = window.IntersectionObserver;
    window.IntersectionObserver = class extends NativeObserver {
      observe(element) {
        if (!element.querySelector(":scope > #intro-film-stage")) super.observe(element);
      }
    };
  });
  await page.clock.install();
  await page.goto(url, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: `
    html { overflow: hidden !important; }
    header, .site-header { visibility: hidden !important; }
    figure:has(#intro-film-stage) {
      position: fixed !important; z-index: 9999 !important; inset: 0 !important;
      width: 100% !important; height: 100% !important; margin: 0 !important;
      padding: 0 !important; border: 0 !important; border-radius: 0 !important;
    }
    #intro-film-stage { width: 100%; height: 100%; border: 0; border-radius: 0; }
    #intro-film-stage [data-film-toggle] { opacity: 0; pointer-events: none; }
  ` });
  const toggle = page.locator("[data-film-toggle]");
  const encoder = spawn(process.env.FFMPEG ?? "ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-framerate", String(rate), "-vcodec", "mjpeg", "-i", "pipe:0",
    "-i", score, "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", output,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const exited = once(encoder, "close");
  try {
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await toggle.evaluate((button) => button.click());
    for (let frame = 0; frame < duration * rate; frame++) {
      const from = Math.round((frame - 1) * 1000 / rate);
      const to = Math.round(frame * 1000 / rate);
      await page.clock.runFor(to - from);
      const jpg = await page.screenshot({ type: "jpeg", quality: 94, timeout: 15_000 });
      if (!encoder.stdin.write(jpg)) await once(encoder.stdin, "drain");
      if (frame % (rate * 3) === 0) {
        if (frame >= rate * 3 && !(await page.locator("[data-webgl=ready]").count())) throw new Error("The 3D scene did not start.");
        console.log(`Rendered ${frame / rate}s`);
      }
    }
    encoder.stdin.end();
    const [code] = await exited;
    if (code !== 0) throw new Error(`FFmpeg exited with code ${code}`);
  } finally {
    if (encoder.exitCode === null) encoder.kill();
  }
} finally {
  await browser.close();
  await unlink(score);
  await rmdir(workspace);
}
