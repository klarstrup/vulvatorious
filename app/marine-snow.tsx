"use client";

import { useEffect, useRef } from "react";
import specksSheet from "../public/marine-snow-specks.png";
import specks from "./marine-snow-specks.json";

// Real specks cut from the backdrop photo by scripts/extract-specks.ts (bun run specks).
type Sprite = (typeof specks)[number];
const byKind = (kind: string) => specks.filter((s) => s.kind === kind);
const POINTS = byKind("point");
const CLUSTERS = byKind("cluster");
const STRANDS = byKind("strand");

interface Flake {
  sprite: Sprite;
  x: number;
  y: number;
  depth: number; // 0 = far (same size as the photo's specks), 1 = close to the viewer
  angle: number;
  spin: number; // radians per second
  speed: number; // CSS px per second, downwards
  alpha: number;
  phase: number; // sideways sway
  swayAmp: number;
  swayFreq: number;
  flare: number; // when its bioluminescent flare started (ms), or 0
}

// One flake per this many square CSS pixels...
const AREA_PER_FLAKE = 6000;
// ...but no denser than one per this many visible artwork pixels. On a large display the
// artwork is stretched, and density tied to CSS pixels alone would outnumber the photo's dust.
const ARTWORK_AREA_PER_FLAKE = 2900;
const MIN_FLAKES = 40;
const MAX_FLAKES = 400;
// Brightens the specks beyond how they appear in the photo.
const GAIN = 1.4;
// Full intensity until the artwork is stretched past this (CSS px per artwork px): phones and
// small windows. Larger displays enlarge every speck, so the snow is damped as the stretch grows.
const TUNED_STRETCH = 1;
// How quickly brightness and count fall off with stretch (0 = not at all).
const BRIGHTNESS_FALLOFF = 0.75;
const COUNT_FALLOFF = 0.5;
// Canvas resolution relative to the artwork's. Above 1, specks glide smoothly instead of
// twinkling as they cross artwork pixels; the sprites are still upscaled like the photo.
const SUPERSAMPLE = 2;
// Bioluminescence: now and then a drifting speck glows cold blue and fades.
const FLARE_GAP_MS = [2500, 6500]; // time between flares, min and max
const FLARE_MS = 2600;
const FLARE_SIZE = 16; // glow diameter in artwork px, before the flake's zoom
const FLARE_RGB = "110, 200, 255";

/** A soft round glow in the flare colour, drawn once and stamped for every flare. */
const createGlow = () => {
  const glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  const ctx = glow.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${FLARE_RGB}, 1)`);
  gradient.addColorStop(0.15, `rgba(${FLARE_RGB}, 0.45)`);
  gradient.addColorStop(0.5, `rgba(${FLARE_RGB}, 0.1)`);
  gradient.addColorStop(1, `rgba(${FLARE_RGB}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return glow;
};

// Quick swell, long fade.
const flareEnvelope = (t: number) =>
  t < 0.12 ? t / 0.12 : (1 - (t - 0.12) / 0.88) ** 2;

const pickSprite = () => {
  const r = Math.random();
  const set = r < 0.72 ? POINTS : r < 0.94 ? CLUSTERS : STRANDS;
  return set[Math.floor(Math.random() * set.length)];
};

const spawn = (width: number, height: number, anywhere: boolean): Flake => {
  // 0 = far away, 1 = close to the viewer. Cubing makes most flakes distant dust.
  const depth = Math.random() ** 3;
  return {
    sprite: pickSprite(),
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -40,
    depth,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.6,
    speed: 4 + depth * 18 + Math.random() * 3, // nearer flakes fall faster
    alpha: (0.85 + Math.random() * 0.15) * (1 - depth * 0.4),
    phase: Math.random() * Math.PI * 2,
    swayAmp: 3 + Math.random() * 10,
    swayFreq: 0.2 + Math.random() * 0.5,
    flare: 0,
  };
};

/**
 * Slowly sinking specks over the backdrop, like particles in deep water.
 * Uses specks taken from the photo, drawn at the photo's scale, so they match the ones
 * already in the picture.
 */
export function MarineSnow({
  backdropWidth,
  backdropHeight,
}: {
  backdropWidth: number;
  backdropHeight: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const image = new Image();
    image.src = specksSheet.src;
    // The sheet with GAIN applied, built once it has loaded.
    let sheet: HTMLCanvasElement | null = null;
    const prepare = () => {
      sheet = document.createElement("canvas");
      sheet.width = image.naturalWidth;
      sheet.height = image.naturalHeight;
      const sheetCtx = sheet.getContext("2d")!;
      sheetCtx.drawImage(image, 0, 0);
      const pixels = sheetCtx.getImageData(0, 0, sheet.width, sheet.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          pixels.data[i + c] = Math.min(255, pixels.data[i + c] * GAIN);
        }
      }
      sheetCtx.putImageData(pixels, 0, 0);
      start();
    };
    const glow = createGlow();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flakes: Flake[] = [];
    let nextFlare = 0;
    let width = 0;
    let height = 0;
    let scale = 1; // canvas px per CSS px
    let coverScale = 1; // CSS px per backdrop px
    let damp = 1; // 1 up to TUNED_STRETCH, less on displays that stretch the artwork further
    let frame = 0;
    let last = 0;

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      // The backdrop uses object-fit: cover, so one artwork pixel spans this many CSS px.
      coverScale = Math.max(width / backdropWidth, height / backdropHeight);
      damp = Math.min(1, TUNED_STRETCH / coverScale);
      scale = Math.min(window.devicePixelRatio || 1, SUPERSAMPLE / coverScale);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const artworkArea = (width / coverScale) * (height / coverScale);
      const count = Math.min(
        MAX_FLAKES,
        Math.max(
          MIN_FLAKES,
          Math.round(
            Math.min(
              (width * height) / AREA_PER_FLAKE,
              artworkArea / ARTWORK_AREA_PER_FLAKE,
            ) *
              damp ** COUNT_FALLOFF,
          ),
        ),
      );
      // Keep existing flakes so a resize (e.g. a mobile URL bar) doesn't make them jump.
      flakes = flakes.slice(0, count);
      while (flakes.length < count) flakes.push(spawn(width, height, true));
    };

    const draw = (now: number) => {
      // Clamp the step so flakes don't leap after the tab was in the background.
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // The sheet holds specks as light on black. "lighter" adds overlapping specks here, and
      // the canvas's mix-blend-screen adds the result onto the photo, so black adds nothing.
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingQuality = "high";
      const intensity = damp ** BRIGHTNESS_FALLOFF;

      if (!nextFlare) nextFlare = now + 1500;
      if (now >= nextFlare) {
        const candidates = flakes.filter(
          (f) => !f.flare && f.y > 0 && f.y < height,
        );
        const chosen =
          candidates[Math.floor(Math.random() * candidates.length)];
        if (chosen) chosen.flare = now;
        const [min, max] = FLARE_GAP_MS;
        nextFlare = now + min + Math.random() * (max - min);
      }

      for (const flake of flakes) {
        flake.y += flake.speed * dt;
        flake.phase += flake.swayFreq * dt;
        flake.angle += flake.spin * dt;
        if (flake.y - 40 > height) {
          Object.assign(flake, spawn(width, height, false));
        }
        const { x: sx, y: sy, w, h } = flake.sprite;
        // Sprite px -> canvas px: same size as the photo's specks; near flakes are magnified.
        const zoom = 1 + flake.depth * 1.5 * damp;
        const k = scale * coverScale * zoom;
        const cos = Math.cos(flake.angle) * k;
        const sin = Math.sin(flake.angle) * k;
        ctx.setTransform(
          cos,
          sin,
          -sin,
          cos,
          (flake.x + Math.sin(flake.phase) * flake.swayAmp) * scale,
          flake.y * scale,
        );
        ctx.globalAlpha = flake.alpha * intensity;
        ctx.drawImage(sheet!, sx, sy, w, h, -w / 2, -h / 2, w, h);

        if (flake.flare) {
          const t = (now - flake.flare) / FLARE_MS;
          if (t >= 1) {
            flake.flare = 0;
            continue;
          }
          const glowAlpha = flareEnvelope(t) * intensity;
          // The speck itself brightens...
          ctx.globalAlpha = glowAlpha;
          ctx.drawImage(sheet!, sx, sy, w, h, -w / 2, -h / 2, w, h);
          // ...inside a soft blue halo, unrotated so it stays round.
          ctx.setTransform(
            k,
            0,
            0,
            k,
            (flake.x + Math.sin(flake.phase) * flake.swayAmp) * scale,
            flake.y * scale,
          );
          ctx.globalAlpha = glowAlpha * 0.9;
          ctx.drawImage(
            glow,
            -FLARE_SIZE / 2,
            -FLARE_SIZE / 2,
            FLARE_SIZE,
            FLARE_SIZE,
          );
        }
      }
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      nextFlare = 0;
      if (reducedMotion.matches || !sheet) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (image.complete) prepare();
    else image.addEventListener("load", prepare);
    start();
    reducedMotion.addEventListener("change", start);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      image.removeEventListener("load", prepare);
      reducedMotion.removeEventListener("change", start);
    };
  }, [backdropWidth, backdropHeight]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen"
    />
  );
}
