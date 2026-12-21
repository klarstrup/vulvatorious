import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BandWindows } from "./band-windows";
import { BuyFooter } from "./footer";
import {
  formatPrice,
  isSoldOut,
  productsByCategory,
  type Product,
} from "./merch";

export const metadata: Metadata = {
  title: "Buy Vulvatorious",
  alternates: { canonical: "/buy" },
};

const categories = productsByCategory();

// The LP variants are all titled "Vulvatorious - …" after the album; under the Vinyl heading
// that is the band's name over and over, so the list drops it (the item page keeps the full
// title).
const listTitle = (product: Product) =>
  product.album && product.title.startsWith(`${product.album} - `)
    ? product.title.slice(product.album.length + 3)
    : product.title;

// The name and price sit in boxes over the photos, a box to each line of a long name: black at
// first, then windows through the photos to the sea once BandWindows has cut them. Hovering
// the band fills them white, with the text black. (The hover is given twice so it also wins
// over the windows' transparent, which would otherwise depend on the order of the CSS.)
const textBox =
  "bg-black px-2 box-decoration-clone transition-colors duration-300 group-data-windows:bg-transparent group-hover:bg-white group-hover:text-black group-hover:group-data-windows:bg-white";

export default function VulvatoriousBuy() {
  return (
    <main>
      {/* No header: the list starts at the top of the page. The V at the bottom leads home. */}
      <h1 className="sr-only">Buy Vulvatorious</h1>
      {/* A section per category, its name running up a white column on the left and staying at
          the top of the screen while its bands scroll past. */}
      {/* One grid for all the sections (each a subgrid of it), so the heading column is as wide
          as the widest name and the bands line up from one section to the next. */}
      <div className="grid grid-cols-[auto_1fr] gap-y-1">
        {categories.map(({ name, soldOut: soldOutSection, products }, c) => {
          const first = c === 0;
          return (
            <section key={name} className="col-span-2 grid grid-cols-subgrid">
              {/* Small on a phone, growing with the screen. Running vertically, px pads along
                  the name (up and down) and py across it (the sides). */}
              {/* Sold out stands apart: white on the sea rather than black on white. */}
              <div className={soldOutSection ? "" : "bg-white text-black"}>
                <h2 className="sticky top-0 px-3 py-1 text-lg sm:py-1.5 sm:text-2xl md:px-4 md:py-3 md:text-3xl lg:px-4 lg:py-5 lg:text-5xl leading-none whitespace-nowrap [writing-mode:vertical-rl] rotate-180">
                  {name}
                </h2>
              </div>
              <ul className="flex flex-col gap-1">
                {products.map((product, i) => {
                  const soldOut = isSoldOut(product);
                  // Each band fills its column, with every photo of the product side by
                  // side across it. A photo's share of the width follows its own shape
                  // (a wide photo gets more), and each is cropped top and bottom to the band.
                  const aspects = product.images.map(
                    (image) => image.width / image.height,
                  );
                  const totalAspect = aspects.reduce((sum, a) => sum + a, 0);
                  return (
                    <li key={product.slug}>
                      <Link
                        href={`/buy/${product.slug}`}
                        data-band
                        className={`group relative flex h-44 md:h-64 overflow-hidden ${soldOut ? "sold-out-photo" : ""}`}
                      >
                        {product.images.map((image, j) => {
                          const share = aspects[j] / totalAspect;
                          const photo = {
                            src: image.src,
                            width: image.width,
                            height: image.height,
                            alt: "",
                            sizes: `${Math.ceil(share * 100)}vw`,
                            // Crop around the subject (focus in merch.json, set in
                            // scripts/bandcamp-merch.ts).
                            style: {
                              objectPosition: `${image.focus.x * 100}% ${image.focus.y * 100}%`,
                            },
                          };
                          return (
                            <span
                              key={image.src}
                              className="relative h-full w-0 min-w-0"
                              // Grow factors that add up to under 1 hand out only part of the
                              // free space (a single tall photo would leave a gap), so give each
                              // its share of 100.
                              style={{ flex: `${share * 100} 1 0%` }}
                            >
                              <Image
                                {...photo}
                                // The first bands are on screen when the page opens.
                                preload={first && i < 3}
                                className="h-full w-full object-cover"
                              />
                              {/* Sold out, the photo is blended into the sea (globals.css), and a
                                  plain copy over it fades in on hover: a blend mode cannot be
                                  faded itself. Same file, so it is fetched once. */}
                              {soldOut ? (
                                <Image
                                  {...photo}
                                  className="sold-out-clear absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                                />
                              ) : null}
                            </span>
                          );
                        })}
                        {/* The name and price, over the photos: name at the top and price at the bottom on a
                        phone, side by side along the bottom on a wide screen. */}
                        {/* The name's size is set here (1em); the price is sized from it so its box is
                            exactly as tall as the boxes of a name on two lines: those are one line
                            (0.85em) plus a box (1.19em, the font's height), 2.05em, and the price's
                            box is 1.19 of its size, so the price is 2.05 / 1.19 = 1.72em. A box spills
                            (1.19 - 0.85) / 2 = 0.17em past its line at each end, more for the bigger
                            price, so each gets that as margin: then both boxes' edges sit on the padding. */}
                        <div className="absolute inset-0 flex flex-col justify-between p-4 text-2xl md:flex-row md:items-end md:gap-10 md:p-10 md:text-5xl 2xl:text-6xl">
                          <h3 className="my-[0.17em] leading-[0.85] wrap-break-word">
                            <span data-window className={textBox}>
                              {/* relative: the text is painted after every line's box, so a
                                  line's box (the lines overlap a little) never covers the
                                  line above when the boxes are white. */}
                              <span className="relative">
                                {listTitle(product)}
                              </span>
                            </span>
                          </h3>
                          {/* Sold out has no price. */}
                          {soldOut ? null : (
                            <div className="self-end my-[0.17em] text-[1.72em] leading-[0.85] tabular-nums shrink-0 text-right">
                              <span data-window className={textBox}>
                                {formatPrice(product.price)}
                              </span>
                            </div>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <BuyFooter />
      <BandWindows />
    </main>
  );
}
