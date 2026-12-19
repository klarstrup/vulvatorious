// The rider is handed to venues as one printed sheet, A4 or US Letter. This prints it with Chrome
// (installed on GitHub's runners and most dev machines) and fails if anything spills onto a
// second page.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

const PUBLIC = path.join(import.meta.dir, "../public");
const ORIGIN = "http://rider.test";

let browser: Browser;
// A cold Chrome start on a busy CI runner can take longer than the 5 s default for hooks.
const LAUNCH_TIMEOUT = 60_000;
beforeAll(async () => {
  browser = await chromium.launch({ channel: "chrome", timeout: LAUNCH_TIMEOUT });
}, LAUNCH_TIMEOUT);
afterAll(() => browser?.close(), LAUNCH_TIMEOUT);

/** Opens the rider with public/ served from disk, so no Next.js server is needed. */
async function openRider({ fonts = true } = {}): Promise<Page> {
  const page = await browser.newPage();
  await page.route(`${ORIGIN}/**`, async (route) => {
    const file = new URL(route.request().url()).pathname;
    if (!fonts && file.startsWith("/fonts/")) return route.abort();
    const body = await readFile(path.join(PUBLIC, file)).catch(() => null);
    if (!body) return route.fulfill({ status: 404 });
    const type = path.extname(file).slice(1);
    const contentType =
      { html: "text/html", png: "image/png", woff2: "font/woff2" }[type] ??
      "application/octet-stream";
    return route.fulfill({ body, contentType });
  });
  await page.goto(`${ORIGIN}/rider/index.html`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const pageCount = (pdf: Buffer) =>
  pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length ?? 0;

const chromeDefaultMargins = {
  top: "0.4in",
  bottom: "0.4in",
  left: "0.4in",
  right: "0.4in",
};

for (const format of ["A4", "Letter"] as const) {
  test(`the rider prints on one ${format} page`, async () => {
    const page = await openRider();
    // With the rider's own margins, and with the margins Chrome uses when a page sets none.
    expect(pageCount(await page.pdf({ format }))).toBe(1);
    const pdf = await page.pdf({ format, margin: chromeDefaultMargins });
    expect(pageCount(pdf)).toBe(1);
  }, 30_000);

  test(`the rider still fits on one ${format} page if its fonts fail to load`, async () => {
    const page = await openRider({ fonts: false });
    expect(pageCount(await page.pdf({ format }))).toBe(1);
  }, 30_000);
}
