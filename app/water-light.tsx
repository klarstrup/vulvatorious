"use client";

import { useEffect, useRef } from "react";

// Smooth 1D value noise in [-1, 1]: random values at whole numbers, eased in between.
const TABLE = Array.from({ length: 256 }, () => Math.random() * 2 - 1);
const noise = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const a = TABLE[i & 255];
  const b = TABLE[(i + 1) & 255];
  return a + (b - a) * f * f * (3 - 2 * f);
};

// Brightness bands: [cycles per second, weight]. A slow swell under uneven surges and a
// fast shimmer. On its own this surges ~12 times a minute; rests() below adds the pauses.
const FLICKER: [number, number][] = [
  [0.06, 0.12],
  [0.23, 0.22],
  [0.83, 0.34],
  [2.3, 0.24],
  [5.9, 0.09],
];
const BASE = 0.62;
// Above 1, peaks become short bright surges over longer dim stretches.
const SURGE = 2.4;

/** 0..1 brightness at time t (s), on its own noise channel. */
const brightness = (t: number, channel: number) => {
  let v = BASE;
  for (const [hz, weight] of FLICKER)
    v += weight * noise(t * hz + channel * 61.7);
  return Math.min(1, Math.max(0, v)) ** SURGE;
};

const smoothstep = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

// After a glow-up fades, the water settles for a while: both glows drop to a faint shimmer
// for a random rest (mostly mid-length, now and then long), then may surge again. The rest
// is shared, so a surge in either glow quiets both; now and then one skips it and two come
// close together. The page also opens calm. Simulated, counting either glow: ~3 glow-ups a
// minute, lasting ~2 s, ~16 s apart typically and rarely more than ~40 s; bright ~9% of the time.
const REST_S: [number, number] = [8, 30]; // shortest rest, plus up to this much more
const OPENING_REST_S: [number, number] = [3, 5];
const PAIR_CHANCE = 0.15;
const CALM = 0.15; // brightness kept while resting
const SETTLE_S = 1.2; // fade into a rest
const SURGE_MAX_S = 2.5; // a glow-up that lingers is settled after this long
const STIR_S = 1.5; // ease out of one
const SURGE_ON = 0.6;
const SURGE_OFF = 0.3;

/** The shared rests between glow-ups. Keeps its own state. */
const rests = () => {
  let surgeFrom: number | null = null;
  let restFrom = -Infinity;
  let restUntil: number | null = null;
  return {
    /** 0 = free to surge, 1 = fully at rest. */
    calm(t: number) {
      restUntil ??= t + OPENING_REST_S[0] + Math.random() * OPENING_REST_S[1];
      if (t >= restUntil) return 0;
      return Math.min(
        smoothstep((t - restFrom) / SETTLE_S),
        smoothstep((restUntil - t) / STIR_S),
      );
    },
    /** Feed the brightest glow each frame; starts a rest once a surge has faded. */
    observe(t: number, b: number) {
      if (restUntil !== null && t < restUntil) return; // settling or resting already
      if (b > SURGE_ON) surgeFrom ??= t;
      if (surgeFrom === null) return;
      if (b < SURGE_OFF || t - surgeFrom > SURGE_MAX_S) {
        surgeFrom = null;
        if (Math.random() > PAIR_CHANCE) {
          restFrom = t;
          restUntil = t + REST_S[0] + Math.random() ** 1.5 * REST_S[1];
        }
      }
    },
  };
};

// How far each glow roams along its edge, in % of its own box: the side glow (189% of the
// backdrop tall) by up to ~30% of the height, the top glow (153%) by up to ~28% of the width.
const TRAVEL = [16, 18.5];

/**
 * The artwork's blue glow, flickering and drifting like light through a moving surface.
 * Each layer has its own noise, so they never fall into step and nothing repeats.
 */
export function WaterLight() {
  const sideRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layers = [sideRef.current, topRef.current];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const rest = rests();

    // The light's values for what follows it (the logo's shadow, the ghost squid), kept in a
    // stylesheet of this component's own: a rule for .follows-water-light, rewritten each frame.
    // React never sees them, so they can't clash with hydration (which may still be under way
    // for the page when this starts), and only the elements the rule matches restyle.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(".follows-water-light {}");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    const shared = (sheet.cssRules[0] as CSSStyleRule).style;
    const share = (name: string, value: string | null) => {
      if (value === null) shared.removeProperty(name);
      else shared.setProperty(name, value);
    };

    const tick = (now: number) => {
      const t = now / 1000;
      const light: number[] = [];
      const quiet = 1 - rest.calm(t) * (1 - CALM);
      const slide: number[] = [];
      layers.forEach((layer, i) => {
        const c = i * 10;
        light[i] = brightness(t, c) * quiet;
        // The patch roams along its edge: a slow wander with a quicker, smaller sway on top,
        // so it lingers, then slips somewhere else. It only wobbles a little off the edge.
        slide[i] =
          noise(t * 0.035 + c + 3) * 0.8 + noise(t * 0.13 + c + 4) * 0.35;
        const wobble = noise(t * 0.07 + c + 5) * 3;
        // It also stretches and squeezes unevenly as the waves above shift.
        const sx = 1 + noise(t * 0.09 + c + 7) * 0.12;
        const sy = 1 + noise(t * 0.11 + c + 8) * 0.12;
        if (!layer) return;
        // In % of the glow's own box: the side glow travels down, the top glow across.
        const [x, y] =
          i === 0
            ? [wobble, slide[i] * TRAVEL[i]]
            : [slide[i] * TRAVEL[i], wobble];
        layer.style.opacity = light[i].toFixed(3);
        layer.style.transform = `translate3d(${x.toFixed(2)}%, ${y.toFixed(2)}%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      });
      // Shared with the logo's shadow (globals.css): it deepens with the light and leans away
      // from wherever the patches have wandered (top glow for x, side glow for y).
      rest.observe(t, Math.max(...light));
      share("--water-light", (light[0] * 0.7 + light[1] * 0.3).toFixed(3));
      share("--water-light-x", slide[1].toFixed(3));
      share("--water-light-y", slide[0].toFixed(3));
      frame = requestAnimationFrame(tick);
    };

    const clearShared = () => {
      for (const name of [
        "--water-light",
        "--water-light-x",
        "--water-light-y",
      ])
        share(name, null);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) {
        for (const layer of layers) {
          if (!layer) continue;
          layer.style.opacity = "";
          layer.style.transform = "";
        }
        clearShared();
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    start();
    reducedMotion.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      reducedMotion.removeEventListener("change", start);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (adopted) => adopted !== sheet,
      );
    };
  }, []);

  return (
    <>
      <div ref={sideRef} className="water-light water-light-side" aria-hidden />
      <div ref={topRef} className="water-light water-light-top" aria-hidden />
    </>
  );
}
