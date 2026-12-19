// The social preview card (what chats and feeds show for a shared link), as a JPEG: the
// artwork is a photo, so a PNG of it weighs ~1.5 MB, too heavy for some link previews.
//
//   bun run og
//
// Writes app/opengraph-image.jpg (Next serves it and adds the og:/twitter: tags).
import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;
const OUT = "app/opengraph-image.jpg";

// Square artwork scaled to the card's width, anchored to the bottom so the squid stays in frame.
const artwork = await sharp("art/illustration.png")
  .resize(WIDTH, WIDTH)
  .extract({ left: 0, top: WIDTH - HEIGHT, width: WIDTH, height: HEIGHT })
  .toBuffer();

// The wordmark, upper left, in white (the file is black, for the printed rider).
const logo = await sharp("public/vulvatorious_logo_tight.png")
  .resize({ width: 620 })
  .negate({ alpha: false })
  .toBuffer();

await sharp(artwork)
  .composite([{ input: logo, left: 70, top: 90 }])
  .flatten({ background: "#000" })
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(OUT);
console.log(`wrote ${OUT}`);
