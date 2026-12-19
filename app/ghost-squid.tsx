import Image from "next/image";
import ghost from "../public/ghost-squid.png";
import crop from "./ghost-squid.json";

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

/**
 * The faded squid painted into the backdrop's upper right, lifted off it (bun run ghost) so it
 * can drift and pulse like something alive out in the dark, and catch the water light as it
 * surges. It is the painting's light alone, added back onto the backdrop it came out of, so at
 * rest the picture is exactly the original. Animation and styles live in globals.css.
 */
export function GhostSquid() {
  return (
    <div
      aria-hidden
      className="ghost-art"
      style={{ aspectRatio: `${crop.sourceWidth} / ${crop.sourceHeight}` }}
    >
      <div
        className="ghost-squid follows-water-light"
        style={{
          left: pct(crop.x, crop.sourceWidth),
          top: pct(crop.y, crop.sourceHeight),
          width: pct(crop.w, crop.sourceWidth),
          height: pct(crop.h, crop.sourceHeight),
        }}
      >
        <div className="ghost-swim">
          <div className="ghost-pulse">
            <Image src={ghost} alt="" fill sizes="38vmax" quality={100} />
            <Image
              src={ghost}
              alt=""
              fill
              sizes="38vmax"
              quality={100}
              className="ghost-glow"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
