// Compare two PNG screenshots pixel by pixel (uses the installed Google Chrome through Playwright).
// Usage: node scripts/pixdiff.mjs <a.png> <b.png> [diff-out.png]
// Prints the share of pixels that differ; exits 1 when the sizes differ.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [a, b, out] = process.argv.slice(2);
if (!a || !b) {
  console.error("usage: node scripts/pixdiff.mjs <a.png> <b.png> [diff-out.png]");
  process.exit(2);
}
const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString("base64")}`;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const page = await browser.newPage();
const result = await page.evaluate(
  async ([srcA, srcB]) => {
    const load = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    const [imgA, imgB] = await Promise.all([load(srcA), load(srcB)]);
    if (imgA.width !== imgB.width || imgA.height !== imgB.height) return { sizeMismatch: `${imgA.width}x${imgA.height} vs ${imgB.width}x${imgB.height}` };
    const pixels = (img) => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height);
    };
    const pa = pixels(imgA);
    const pb = pixels(imgB);
    const diff = new ImageData(pa.width, pa.height);
    let changed = 0;
    let minX = pa.width, minY = pa.height, maxX = -1, maxY = -1;
    for (let i = 0; i < pa.data.length; i += 4) {
      const delta = Math.abs(pa.data[i] - pb.data[i]) + Math.abs(pa.data[i + 1] - pb.data[i + 1]) + Math.abs(pa.data[i + 2] - pb.data[i + 2]);
      const differs = delta > 24;
      if (differs) {
        changed++;
        const p = i / 4, x = p % pa.width, y = Math.floor(p / pa.width);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      diff.data[i] = differs ? 255 : pa.data[i] * 0.3 + 178;
      diff.data[i + 1] = differs ? 0 : pa.data[i + 1] * 0.3 + 178;
      diff.data[i + 2] = differs ? 0 : pa.data[i + 2] * 0.3 + 178;
      diff.data[i + 3] = 255;
    }
    const c = document.createElement("canvas");
    c.width = pa.width;
    c.height = pa.height;
    c.getContext("2d").putImageData(diff, 0, 0);
    return { changed, total: pa.width * pa.height, box: changed ? [minX, minY, maxX, maxY] : null, png: c.toDataURL("image/png") };
  },
  [dataUrl(a), dataUrl(b)],
);
await browser.close();

if (result.sizeMismatch) {
  console.error(`size mismatch: ${result.sizeMismatch}`);
  process.exit(1);
}
const pct = ((result.changed / result.total) * 100).toFixed(3);
console.log(`${result.changed} of ${result.total} pixels differ (${pct}%)${result.box ? `, inside box x ${result.box[0]}–${result.box[2]}, y ${result.box[1]}–${result.box[3]}` : ""}`);
if (out) {
  writeFileSync(out, Buffer.from(result.png.split(",")[1], "base64"));
  console.log(`diff image: ${out} (changed pixels in red)`);
}
