// Screenshot a route of the running dev server at the design size (1440x960).
// Usage: pnpm --filter @fm/web shot <route> <out.png> [--full] [--width=1440] [--height=960]
import { chromium } from "playwright";

const [route = "/dashboard", out = "shot.png", ...flags] = process.argv.slice(2);
const flag = (name, fallback) => Number(flags.find((f) => f.startsWith(`--${name}=`))?.split("=")[1] ?? fallback);
const base = process.env.BASE_URL ?? "http://localhost:5173";

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" }) // uses the installed Google Chrome;
const context = await browser.newContext({ viewport: { width: flag("width", 1440), height: flag("height", 960) } });
if (!["/login", "/firms"].includes(route)) {
  await context.addInitScript(() => {
    localStorage.setItem(
      "fm-session",
      JSON.stringify({ state: { user: { name: "Demo User", email: "demo@adton.in" }, firmId: "adton", workingDate: "2026-11-16" }, version: 0 }),
    );
  });
} else if (route === "/firms") {
  await context.addInitScript(() => {
    localStorage.setItem(
      "fm-session",
      JSON.stringify({ state: { user: { name: "Demo User", email: "demo@adton.in" }, firmId: null, workingDate: "2026-11-16" }, version: 0 }),
    );
  });
}
const page = await context.newPage();
page.on("pageerror", (e) => console.error("PAGE ERROR:", e.message));
page.on("console", (m) => m.type() === "error" && console.error("CONSOLE ERROR:", m.text()));
await page.goto(base + route, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, fullPage: flags.includes("--full") });
console.log(`saved ${out} (${page.url()})`);
await browser.close();
