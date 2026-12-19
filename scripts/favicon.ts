// favicon.ico for browsers, bots and link-preview crawlers that ask for /favicon.ico rather
// than reading the page's icon links: the app icon at 16, 32 and 48 px.
//
//   bun run favicon
//
// Writes app/favicon.ico. Each size is stored as PNG inside the ICO, which every current
// browser and Windows reads.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const SOURCE = "app/icon.png";
const OUT = "app/favicon.ico";
const SIZES = [16, 32, 48];

const images = await Promise.all(
  SIZES.map((size) =>
    sharp(SOURCE).resize(size, size).png({ compressionLevel: 9 }).toBuffer(),
  ),
);

// ICONDIR header, then one 16-byte ICONDIRENTRY per image, then the images.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);
let offset = header.length + 16 * images.length;
const entries = images.map((image, i) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(SIZES[i] % 256, 0); // width (0 means 256)
  entry.writeUInt8(SIZES[i] % 256, 1); // height
  entry.writeUInt8(0, 2); // no palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(image.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += image.length;
  return entry;
});

await writeFile(OUT, Buffer.concat([header, ...entries, ...images]));
console.log(`wrote ${OUT}`);
