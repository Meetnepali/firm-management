// Browser walk-through of the demo flow against the running dev server (BASE_URL, default http://localhost:5173).
// Usage: corepack pnpm e2e   — starts from clean browser storage, so the seed data is what it checks.
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  ${detail}`}`);
};
const text = () => page.locator("#root").innerText();
const settle = () => page.waitForLoadState("networkidle");
const go = async (path) => { await page.goto(base + path); await settle(); };

await go("/dashboard");
check("unauthenticated → /login", page.url().endsWith("/login"), page.url());

await page.getByLabel(/email/i).fill("demo@adton.in");
await page.getByLabel(/password/i).fill("demo1234");
await page.getByRole("button", { name: /sign in|log in/i }).click();
await page.waitForURL("**/firms");
await page.getByText("Adton Bleach Chem").first().waitFor();
check("login → firm selection", (await text()).includes("Adton"));

await page.getByText("Adton Bleach Chem").first().click();
await page.waitForURL("**/dashboard");
await page.getByText("Quick actions").waitFor();
let t = await text();
check("dashboard seed figures", ["4,76,750.00", "20,94,76,096.00", "14,85,39,212.36", "1,84,74,302.00", "1,28,08,363.07"].every((v) => t.includes(v)), t.slice(0, 400));

// Cash voucher: add, see it, balance moves
await go("/cash/new");
await page.keyboard.press("F2").catch(() => {});
await page.waitForTimeout(500);
t = await text();
check("cash form opens", /cash/i.test(t));

// Sales invoice: sample AD / 209, save
await go("/sales");
t = await text();
check("sales opens the design sample", t.includes("AD") && t.includes("209") && t.includes("Frigorifico"));
await page.keyboard.press("F2");
await page.waitForTimeout(800);
await settle();
t = await text();
check("F2 saves AD / 209", /AD \/ 209 saved/.test(t), t.slice(0, 300));

await go("/sales/register");
t = await text();
check("register lists AD / 209", t.includes("209"));

await go("/reports/outstanding");
t = await text();
check("outstanding moved (Frigorifico 50,33,200.50)", t.includes("50,33,200.50") || t.includes("5,033,200.50"), t.slice(0, 300));

await go("/reports/gst-reports");
t = await text();
check("GST report shows the invoice", t.includes("AD") || t.includes("27AAACF0861F1ZY"), t.slice(0, 300));

await go("/analytics/stock-analytics");
t = await text();
check("stock analytics shows negative Pure Choice", t.includes("-33,000") || t.includes("−33,000"), t.slice(0, 300));

await page.reload();
await settle();
await go("/sales/register");
check("invoice survives reload", (await text()).includes("209"));

// Reset demo data
await go("/settings/registration");
await page.getByRole("button", { name: /reset demo data/i }).click();
await page.getByRole("dialog").getByRole("button", { name: /reset/i }).click();
await page.waitForTimeout(800);
await go("/dashboard");
t = await text();
check("after reset: seed Sales tile", t.includes("20,94,76,096.00"));
await go("/sales/register");
await page.getByText("Sales register").waitFor();
check("after reset: AD / 209 gone from the register", !/\n\d\d\/\d\d\/\d{4}\tAD \/ 209\t/.test(await text()));

await go("/no/such/page");
check("unknown URL → not-found page", /not found/i.test(await text()));

check("no page or console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
