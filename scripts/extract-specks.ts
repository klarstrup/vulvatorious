// Cuts real specks out of the backdrop photo into a sprite sheet for the marine snow,
// so the moving particles look like the ones already in the picture.
//
//   bun run specks
//
// Writes assets/marine-snow-specks.png (specks as light on black) and app/marine-snow-specks.json.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const SOURCE = "art/illustration_wo_squid.png";
const ATLAS = "assets/marine-snow-specks.png";
const META = "app/marine-snow-specks.json";

const BG_RADIUS = 10; // local background = mean of this neighbourhood
const THRESHOLD = 30; // luminance above local background that counts as speck
const MIN_PEAK = 55; // drop specks too faint to read
const PAD = 2;
const ATLAS_WIDTH = 256;
const PICK = { small: 48, medium: 20, large: 12 };

const { data, info } = await sharp(SOURCE)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const N = W * H;

// Summed-area tables give the local mean of each channel in O(1) per pixel.
const integral = (channel: number) => {
  const sum = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += data[(y * W + x) * 3 + channel];
      sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
    }
  }
  return sum;
};
const sums = [integral(0), integral(1), integral(2)];
const localMean = (channel: number, x: number, y: number) => {
  const x0 = Math.max(0, x - BG_RADIUS);
  const y0 = Math.max(0, y - BG_RADIUS);
  const x1 = Math.min(W, x + BG_RADIUS + 1);
  const y1 = Math.min(H, y + BG_RADIUS + 1);
  const s = sums[channel];
  const total =
    s[y1 * (W + 1) + x1] -
    s[y0 * (W + 1) + x1] -
    s[y1 * (W + 1) + x0] +
    s[y0 * (W + 1) + x0];
  return total / ((x1 - x0) * (y1 - y0));
};

// Light each pixel adds over its surroundings, per channel.
const excess = new Float32Array(N * 3);
const lum = new Float32Array(N);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    for (let c = 0; c < 3; c++) {
      excess[i * 3 + c] = Math.max(0, data[i * 3 + c] - localMean(c, x, y));
    }
    lum[i] =
      0.299 * excess[i * 3] +
      0.587 * excess[i * 3 + 1] +
      0.114 * excess[i * 3 + 2];
  }
}

// Connected bright regions (8-connectivity) are individual specks.
interface Speck {
  pixels: number[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  peak: number;
}
const seen = new Uint8Array(N);
const specks: Speck[] = [];
for (let start = 0; start < N; start++) {
  if (seen[start] || lum[start] < THRESHOLD) continue;
  const speck: Speck = { pixels: [], x0: W, y0: H, x1: 0, y1: 0, peak: 0 };
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W;
    const y = (i / W) | 0;
    speck.pixels.push(i);
    speck.x0 = Math.min(speck.x0, x);
    speck.y0 = Math.min(speck.y0, y);
    speck.x1 = Math.max(speck.x1, x);
    speck.y1 = Math.max(speck.y1, y);
    speck.peak = Math.max(speck.peak, lum[i]);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (!seen[j] && lum[j] >= THRESHOLD) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
  }
  specks.push(speck);
}

const usable = specks.filter(
  (s) =>
    s.peak >= MIN_PEAK &&
    s.x0 >= PAD &&
    s.y0 >= PAD &&
    s.x1 < W - PAD &&
    s.y1 < H - PAD &&
    s.x1 - s.x0 < 20 &&
    s.y1 - s.y0 < 20,
);

// Deterministic shuffle so re-running gives the same sheet.
let seed = 42;
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pick = (list: Speck[], count: number) =>
  list
    .map((s) => [random(), s] as const)
    .toSorted((a, b) => a[0] - b[0])
    .slice(0, count)
    .map(([, s]) => s);

const chosen = [
  ...pick(
    usable.filter((s) => s.pixels.length <= 4),
    PICK.small,
  ).map((s) => ({ ...s, kind: "point" as const })),
  ...pick(
    usable.filter((s) => s.pixels.length > 4 && s.pixels.length <= 20),
    PICK.medium,
  ).map((s) => ({ ...s, kind: "cluster" as const })),
  ...pick(
    usable.filter((s) => s.pixels.length > 20 && s.pixels.length <= 160),
    PICK.large,
  ).map((s) => ({ ...s, kind: "strand" as const })),
];

// Shelf-pack into the sheet; keep only each speck's own pixels plus a soft 1px edge.
const sprites: {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "point" | "cluster" | "strand";
}[] = [];
let cx = 0;
let cy = 0;
let shelf = 0;
for (const s of chosen) {
  const w = s.x1 - s.x0 + 1 + PAD * 2;
  const h = s.y1 - s.y0 + 1 + PAD * 2;
  if (cx + w > ATLAS_WIDTH) {
    cx = 0;
    cy += shelf;
    shelf = 0;
  }
  sprites.push({ x: cx, y: cy, w, h, kind: s.kind });
  cx += w;
  shelf = Math.max(shelf, h);
}
const atlasHeight = cy + shelf;
const atlas = Buffer.alloc(ATLAS_WIDTH * atlasHeight * 3);

chosen.forEach((s, n) => {
  const own = new Set(s.pixels);
  const { x: ax, y: ay, w, h } = sprites[n];
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const sx = s.x0 - PAD + px;
      const sy = s.y0 - PAD + py;
      const i = sy * W + sx;
      let weight = own.has(i) ? 1 : 0;
      if (!weight) {
        // Neighbours of the speck keep half their light, so edges fade as in the photo.
        for (let dy = -1; dy <= 1 && !weight; dy++)
          for (let dx = -1; dx <= 1 && !weight; dx++)
            if (own.has(i + dy * W + dx)) weight = 0.5;
      }
      if (!weight) continue;
      const o = ((ay + py) * ATLAS_WIDTH + ax + px) * 3;
      for (let c = 0; c < 3; c++) {
        atlas[o + c] = Math.min(255, Math.round(excess[i * 3 + c] * weight));
      }
    }
  }
});

await sharp(atlas, {
  raw: { width: ATLAS_WIDTH, height: atlasHeight, channels: 3 },
})
  .png({ compressionLevel: 9 })
  .toFile(ATLAS);
await writeFile(META, JSON.stringify(sprites) + "\n");

console.log(
  `${specks.length} specks found, ${usable.length} usable, ${chosen.length} written to ${ATLAS} (${ATLAS_WIDTH}x${atlasHeight})`,
);
