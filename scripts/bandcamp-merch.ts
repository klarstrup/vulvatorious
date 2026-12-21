// Test data for the merch shop: everything Vulvatorious sells on Bandcamp, with every photo.
//
//   bun run bandcamp
//
// Reads the merch items (vulvatorious.bandcamp.com/merch) and the physical formats of each
// album (the LPs), and writes them to public/bandcamp/: merch.json, plus each photo as
// <product slug>-<n>.<ext>, shrunk to fit 2400 px (the originals, up to 5000 px, add up to
// over 150 MB; each entry keeps the original's URL). Bandcamp has no public API for this, so
// it reads the item data each Bandcamp page embeds as JSON (data-tralbum). Re-run it to refresh.
// oxlint-disable no-await-in-loop -- one request at a time, a second apart (see get())
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const STORE = "https://vulvatorious.bandcamp.com";
const OUT = "public/bandcamp";
// Bandcamp's image server; size 0 is the original upload.
const imageUrl = (imageId: number) =>
  `https://f4.bcbits.com/img/${imageId}_0.jpg`;
const MAX_IMAGE_SIZE = 2400;

/**
 * Where each photo's subject is, for crops to centre on (the shop's narrow product bands show a
 * strip across each photo), as fractions of its width and height; 0.5, 0.5 is the middle. Set
 * by eye: sharp's automatic guesses (attention, entropy) went for skin, rugs and windows. A photo
 * not listed here is centred. Keyed by the photo's file name.
 */
const LP_COVER = { y: 0.4 }; // the album cover held up: the logo is at the top
const FOCUS: Record<string, { x?: number; y?: number }> = {
  "t-shirt-v-logo-backpiece-3.jpg": { y: 0.35 },
  "t-shirt-logo-black-1.jpg": { y: 0.3 },
  "t-shirt-logo-white-1.jpg": { y: 0.4 },
  "vulva-mug-1.jpg": { y: 0.35 },
  "vulva-tote-bag-1.jpg": { y: 0.6 },
  "vulva-tote-bag-2.jpg": { y: 0.35 },
  "t-shirt-squid-3.jpg": { y: 0.45 },
  "t-shirt-squid-4.jpg": { y: 0.45 },
  "t-shirt-vagina-dentata-1.jpg": { y: 0.38 },
  "vulvatorious-zine-1.jpg": { y: 0.35 },
  "vulvatorious-vinyl-lp-ltd-edition-transparent-turquoise-black-splatter-1.png":
    { y: 0.3 },
  "vulvatorious-vinyl-lp-black-2.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ltd-edition-blue-swirl-2.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ltd-edition-red-orange-swirl-2.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ltd-edition-red-brown-swirl-2.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ultra-ltd-edition-green-white-swirl-2.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ultra-ltd-edition-solid-blue-swirl-3.jpg": LP_COVER,
  "vulvatorious-vinyl-lp-ultra-ltd-edition-transparent-blue-swirl-2.jpg":
    LP_COVER,
  "vulvatorious-vinyl-lp-ultra-ltd-edition-mosaic-2.jpg": LP_COVER,
};

interface BandcampOption {
  title: string;
  sku: string | null;
  quantity_available: number | null;
}

interface BandcampPackage {
  id: number;
  title: string;
  type_name: string;
  url: string | null;
  sku: string | null;
  price: number;
  currency: string;
  quantity_available: number | null;
  edition_size: number | null;
  description: string | null;
  options_title: string | null;
  options: BandcampOption[] | null;
  arts: { image_id: number }[] | null;
  new_date: string | null;
  release_date: string | null;
}

interface BandcampItem {
  item_type: string;
  current: { title: string };
  art_id?: number;
  packages?: BandcampPackage[];
}

export interface MerchImage {
  /** Where the site serves it (from public/bandcamp/): next/image's src, with width and height. */
  src: string;
  width: number;
  height: number;
  /** The original, full-size upload on Bandcamp. */
  source: string;
  /**
   * Where the subject is, as fractions of the width and height (0.5, 0.5 is the middle): where
   * crops centre. Use it as CSS object-position: `${x * 100}% ${y * 100}%`.
   */
  focus: { x: number; y: number };
}

export interface MerchProduct {
  slug: string;
  bandcampId: number;
  title: string;
  /** Bandcamp's product type: "T-Shirt/Shirt", "Vinyl LP", "Hat", "Bag", ... */
  type: string;
  /** For records: the album this is a format of. */
  album: string | null;
  url: string;
  sku: string | null;
  price: number;
  currency: string;
  /** How many are left; 0 is sold out. For sized items, the total of the sizes. */
  quantityAvailable: number | null;
  editionSize: number | null;
  description: string | null;
  /** What the options are, e.g. "Shirt size". */
  optionsTitle: string | null;
  options: {
    title: string;
    sku: string | null;
    quantityAvailable: number | null;
  }[];
  images: MerchImage[];
  /** Bandcamp's "new" date for it (when it was listed, or last relisted), as an ISO date. */
  date: string | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url: string): Promise<Response> {
  // One request a second: this is someone else's server.
  await sleep(1000);
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const decodeAttribute = (value: string) =>
  value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/** The item data a Bandcamp item page embeds in its data-tralbum attribute. */
async function readItem(url: string): Promise<BandcampItem> {
  const html = await (await get(url)).text();
  const match = html.match(/data-tralbum="([^"]*)"/);
  if (!match) throw new Error(`${url}: no data-tralbum`);
  return JSON.parse(decodeAttribute(match[1]));
}

/** The distinct links on a page that point at a given kind of item ("merch" or "album"). */
async function linksTo(pageUrl: string, kind: string): Promise<string[]> {
  const html = await (await get(pageUrl)).text();
  const paths = html.matchAll(
    new RegExp(`href="(?:${STORE})?(/${kind}/[^"?#]+)"`, "g"),
  );
  return [...new Set([...paths].map(([, p]) => p))].map(
    (p) => new URL(p, STORE).href,
  );
}

const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036F]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");

const isoDate = (date: string | null) =>
  date ? new Date(date).toISOString().slice(0, 10) : null;

async function saveImages(
  slug: string,
  pkg: BandcampPackage,
): Promise<MerchImage[]> {
  const images: MerchImage[] = [];
  for (const [i, { image_id }] of (pkg.arts ?? []).entries()) {
    const source = imageUrl(image_id);
    const original = Buffer.from(await (await get(source)).arrayBuffer());
    const { format } = await sharp(original).metadata();
    // PNGs stay PNG (they may be transparent); everything else becomes JPEG.
    const png = format === "png";
    const file = `${slug}-${i + 1}.${png ? "png" : "jpg"}`;
    // Apply the camera's orientation tag before it is dropped.
    const upright = await sharp(original).rotate().toBuffer();
    const resized = sharp(upright)
      // Some photos were uploaded framed in black bars (T-Shirt – Logo (Black), Vagina Dentata);
      // cut off any edge that is nearly pure black all the way along.
      .trim({ background: "#000000", threshold: 24 })
      .resize(MAX_IMAGE_SIZE, MAX_IMAGE_SIZE, {
        fit: "inside",
        withoutEnlargement: true,
      });
    const { width, height } = await (
      png
        ? resized.png({ compressionLevel: 9 })
        : resized.jpeg({ quality: 85, mozjpeg: true })
    ).toFile(path.join(OUT, file));
    const focus = { x: 0.5, y: 0.5, ...FOCUS[file] };
    images.push({ src: `/bandcamp/${file}`, width, height, source, focus });
  }
  return images;
}

async function toProduct(
  pkg: BandcampPackage,
  album: string | null,
  pageUrl: string,
): Promise<MerchProduct> {
  // Merch items have their own page; an album's formats share the album's page.
  const url = pkg.url ? new URL(pkg.url, STORE).href : pageUrl;
  const slug = pkg.url?.startsWith("/merch/")
    ? pkg.url.slice("/merch/".length)
    : slugify(
        pkg.title.startsWith(`${album} - `)
          ? `${album} ${pkg.type_name} ${pkg.title.slice(album!.length + 3)}`
          : pkg.title,
      );
  const options = (pkg.options ?? []).map((o) => ({
    title: o.title,
    sku: o.sku,
    quantityAvailable: o.quantity_available,
  }));
  return {
    slug,
    bandcampId: pkg.id,
    title: pkg.title,
    type: pkg.type_name,
    album,
    url,
    sku: pkg.sku,
    price: pkg.price,
    currency: pkg.currency,
    quantityAvailable: pkg.quantity_available,
    editionSize: pkg.edition_size,
    description: pkg.description?.trim() || null,
    optionsTitle: options.length ? pkg.options_title : null,
    options,
    images: await saveImages(slug, pkg),
    date: isoDate(pkg.new_date ?? pkg.release_date),
  };
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const products: MerchProduct[] = [];

for (const url of await linksTo(`${STORE}/merch`, "merch")) {
  const item = await readItem(url);
  for (const pkg of item.packages ?? [])
    products.push(await toProduct(pkg, null, url));
  console.log(`${url}: ${item.packages?.length ?? 0} product(s)`);
}

// /music lists the albums, or, for a band with a single album, is that album's page.
const albums = new Set([
  ...(await linksTo(`${STORE}/music`, "album")),
  ...(await linksTo(`${STORE}/merch`, "album")),
]);
for (const url of albums) {
  const item = await readItem(url);
  const album = item.current.title;
  for (const pkg of item.packages ?? [])
    products.push(await toProduct(pkg, album, url));
  console.log(`${url}: ${item.packages?.length ?? 0} physical format(s)`);
}

// A FOCUS entry for a photo that is gone (renamed or removed on Bandcamp) is a mistake to fix.
const files = new Set(
  products.flatMap((p) =>
    p.images.map((i) => i.src.slice("/bandcamp/".length)),
  ),
);
const unknown = Object.keys(FOCUS).filter((file) => !files.has(file));
if (unknown.length) {
  throw new Error(`FOCUS names photos that are gone: ${unknown.join(", ")}`);
}

await writeFile(
  path.join(OUT, "merch.json"),
  `${JSON.stringify(products, null, 2)}\n`,
);
const imageCount = products.reduce((sum, p) => sum + p.images.length, 0);
console.log(
  `Wrote ${products.length} products and ${imageCount} images to ${OUT}/`,
);
