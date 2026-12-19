// Lifts the faded, painted squid in the backdrop's upper right off the picture, so it can
// move on its own.
//
//   bun run ghost
//
// The painting is light laid over a dark starfield, so it is separated as the light it adds:
// public/backdrop.png is the photo with that light taken out (every star and speck stays put)
// and public/ghost-squid.png is the light alone, on black, cropped. Drawn on top of each other
// with additive blending they give back the original exactly; when the ghost moves, the
// painting glides over the stars instead of uncovering anything. app/ghost-squid.json has the
// crop in source pixels.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const SOURCE = "public/illustration_wo_squid.png";
const BASE = "public/backdrop.png";
const GHOST = "public/ghost-squid.png";
const META = "app/ghost-squid.json";

// Outline around the painting, in source pixels, kept clear of the speckled haze below it.
const OUTLINE: [number, number][] = [
  [620, 240],
  [840, 225],
  [885, 300],
  [965, 460],
  [955, 515],
  [800, 515],
  [700, 452],
  [618, 405],
];
const OUTLINE_FEATHER = 12;
const STAR_EXCESS = 18; // brighter than its median by this much = a star, not paint
const PAINT = [10, 20]; // smoothed luminance ramp from background to paint
const BACKGROUND_RADII = [20, 60, 160]; // near first, wider where the paint is broad
const PAD = 8;

const { data, info } = await sharp(SOURCE)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const N = W * H;
const median = await sharp(SOURCE).removeAlpha().median(5).raw().toBuffer();
const smooth = await sharp(SOURCE).removeAlpha().median(7).raw().toBuffer();

const lum = (buf: Uint8Array | Float32Array, i: number) =>
  0.3 * buf[i * 3] + 0.5 * buf[i * 3 + 1] + 0.2 * buf[i * 3 + 2];
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Mean over a square of the given radius, for each of `channels` interleaved channels. */
const boxBlur = (src: Float32Array, channels: number, radius: number) => {
  const out = new Float32Array(src.length);
  const sum = new Float64Array((W + 1) * (H + 1));
  for (let c = 0; c < channels; c++) {
    for (let y = 0; y < H; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        row += src[(y * W + x) * channels + c];
        sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
      }
    }
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(H, y + radius + 1);
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(W, x + radius + 1);
        const total =
          sum[y1 * (W + 1) + x1] -
          sum[y0 * (W + 1) + x1] -
          sum[y1 * (W + 1) + x0] +
          sum[y0 * (W + 1) + x0];
        out[(y * W + x) * channels + c] = total / ((x1 - x0) * (y1 - y0));
      }
    }
  }
  return out;
};
// Three box passes approximate a Gaussian.
const blur = (src: Float32Array, channels: number, radius: number) =>
  boxBlur(
    boxBlur(boxBlur(src, channels, radius), channels, radius),
    channels,
    radius,
  );

// Soft-edged outline.
const inside = (x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i];
    const [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
};
const outline = new Float32Array(N);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) outline[y * W + x] = inside(x, y) ? 1 : 0;
const region = blur(outline, 1, Math.round(OUTLINE_FEATHER / 3));

// Where the paint is: smoothed brightness above the dark background, inside the outline.
const paint = new Float32Array(N);
for (let i = 0; i < N; i++)
  paint[i] = region[i] * smoothstep(PAINT[0], PAINT[1], lum(smooth, i));
// Grown a little, so the paint's faint edges go with it rather than staying behind.
const coverage = blur(paint, 1, 2).map((v) => Math.min(1, v * 1.6));

// The background under the paint: the surroundings' smoothed colour, filled in across the
// painted area by weighting each pixel by how unpainted it is. Each wider radius takes over
// where the nearer one found too little background to go on.
const weight = new Float32Array(N);
const weighted = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  weight[i] = 1 - coverage[i];
  for (let c = 0; c < 3; c++)
    weighted[i * 3 + c] = smooth[i * 3 + c] * weight[i];
}
const background = new Float32Array(N * 3);
const settled = new Float32Array(N); // how much of each pixel's estimate is decided
for (const radius of BACKGROUND_RADII) {
  const r = Math.round(radius / 3);
  const wb = blur(weight, 1, r);
  const vb = blur(weighted, 3, r);
  const last = radius === BACKGROUND_RADII.at(-1);
  for (let i = 0; i < N; i++) {
    const trust = last ? 1 : smoothstep(0.05, 0.3, wb[i]);
    const take = trust * (1 - settled[i]);
    if (take <= 0) continue;
    for (let c = 0; c < 3; c++)
      background[i * 3 + c] += take * (vb[i * 3 + c] / Math.max(wb[i], 1e-4));
    settled[i] += take;
  }
}

// The light the paint adds, with stars left out (they stay in the backdrop).
const light = new Float32Array(N * 3);
let minX = W,
  minY = H,
  maxX = 0,
  maxY = 0;
for (let i = 0; i < N; i++) {
  if (coverage[i] <= 0.002) continue;
  const star = lum(data, i) - lum(median, i) > STAR_EXCESS;
  for (let c = 0; c < 3; c++) {
    const source = star ? median[i * 3 + c] : data[i * 3 + c];
    light[i * 3 + c] =
      Math.max(0, source - background[i * 3 + c]) * coverage[i];
  }
  const x = i % W;
  const y = (i - x) / W;
  minX = Math.min(minX, x);
  minY = Math.min(minY, y);
  maxX = Math.max(maxX, x);
  maxY = Math.max(maxY, y);
}

// Round so the backdrop and the ghost add back up to the source exactly.
const ghostFull = new Uint8Array(N * 3);
const base = new Uint8Array(N * 3);
for (let i = 0; i < N * 3; i++) {
  ghostFull[i] = Math.round(light[i]);
  base[i] = data[i] - ghostFull[i];
}

const crop = {
  x: Math.max(0, minX - PAD),
  y: Math.max(0, minY - PAD),
  w: 0,
  h: 0,
  sourceWidth: W,
  sourceHeight: H,
};
crop.w = Math.min(W, maxX + PAD + 1) - crop.x;
crop.h = Math.min(H, maxY + PAD + 1) - crop.y;

await sharp(base, { raw: { width: W, height: H, channels: 3 } })
  .png({ compressionLevel: 9 })
  .toFile(BASE);
await sharp(ghostFull, { raw: { width: W, height: H, channels: 3 } })
  .extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h })
  .png({ compressionLevel: 9 })
  .toFile(GHOST);
await writeFile(META, `${JSON.stringify(crop, null, 2)}\n`);
console.log(`ghost ${crop.w}×${crop.h} at ${crop.x},${crop.y}`);
