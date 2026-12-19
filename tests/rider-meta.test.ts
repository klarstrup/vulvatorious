// The rider is a static page, so its link-preview tags point at the site's preview image by
// hand. This catches the image being renamed or resized without the rider following.
import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.join(import.meta.dir, "..");

test("the rider's preview image is the one the site serves, at its real size", async () => {
  const html = await readFile(path.join(ROOT, "public/rider/index.html"), "utf8");
  const meta = (property: string) =>
    html.match(new RegExp(`property="${property}"\\s+content="([^"]+)"`))?.[1];

  // Next serves app/opengraph-image.jpg at /opengraph-image.jpg.
  const image = new URL(meta("og:image") ?? "");
  expect(image.pathname).toBe("/opengraph-image.jpg");
  const { width, height } = await sharp(
    path.join(ROOT, "app/opengraph-image.jpg"),
  ).metadata();
  expect(meta("og:image:width")).toBe(String(width));
  expect(meta("og:image:height")).toBe(String(height));
});
