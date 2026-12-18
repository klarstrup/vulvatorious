import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Vulvatorious";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const dataUrl = async (file: string) =>
  `data:image/png;base64,${await readFile(join(process.cwd(), "public", file), "base64")}`;

const illustration = await dataUrl("illustration.png");
const logo = await dataUrl("vulvatorious_logo_tight.png");

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        position: "relative",
        width: "100%",
        height: "100%",
        background: "#000",
      }}
    >
      {/* Square artwork scaled to the card's width, anchored to the bottom so the squid stays in frame. */}
      <img
        src={illustration}
        width={size.width}
        height={size.width}
        style={{ position: "absolute", left: 0, bottom: 0 }}
        alt=""
      />
      <img
        src={logo}
        width={620}
        height={Math.round((620 * 1903) / 5266)}
        style={{ position: "absolute", left: 70, top: 90 }}
        alt=""
      />
    </div>,
    size,
  );
}
