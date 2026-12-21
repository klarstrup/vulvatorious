import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BandWindows } from "../band-windows";
import { BuyFooter } from "../footer";
import { findProduct, formatPrice, isSoldOut, products } from "../merch";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/buy/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);
  return product
    ? {
        title: `${product.title} | Vulvatorious`,
        // The root layout's canonical is "/"; each product is its own page.
        alternates: { canonical: `/buy/${product.slug}` },
      }
    : {};
}

export default function VulvatoriousMerchItem({
  params,
}: PageProps<"/buy/[slug]">) {
  return (
    // Like ZA/UM Atelier's product pages. Wide screens: two halves, and the page itself scrolls;
    // the photos run down the left while the right half's text stays pinned at the top and the
    // price at the bottom, until the photos end. Phones: the photos are a row to swipe through,
    // then the text and the price. Nothing of the sea shows but through the windows: the page
    // is photos, white and black, at least a screen tall.
    <>
      <main className="flex flex-1 flex-col md:grid md:grid-cols-2">
        {/* The slug is read inside Suspense, so the frame is shared by every product page and
          navigating between them is instant (Next.js's instant navigations). */}
        <Suspense fallback={<div className="h-[82vw] md:h-screen" />}>
          <Product params={params} />
        </Suspense>
      </main>
      {/* The V on the sea below, as under the list. */}
      <BuyFooter />
    </>
  );
}

// The price bar, and the size of its price and Buy.
const bar =
  "relative isolate text-white mt-auto flex items-end justify-between gap-6 px-4 py-6 md:sticky md:bottom-0 md:px-8";
const big = "text-6xl md:text-[min(8rem,calc(11vw-24px))] leading-none";
const hoverWhite =
  "transition-colors duration-300 group-hover/buy:bg-white group-hover/buy:text-black";

async function Product({ params }: Pick<PageProps<"/buy/[slug]">, "params">) {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) notFound();
  const soldOut = isSoldOut(product);

  return (
    <>
      {/* overscroll-x-none: swiping past the last photo neither bounces nor goes back a page. */}
      <div className="flex overflow-x-auto overscroll-x-none snap-x snap-mandatory bg-white md:block md:overflow-visible">
        {product.images.map((image, i) => (
          <Image
            key={image.src}
            src={image.src}
            width={image.width}
            height={image.height}
            alt={i === 0 ? product.title : ""}
            // Phones: 82vw tall, so as wide as its shape makes it; wide screens: half the screen.
            sizes="(min-width: 768px) 50vw, 82vw"
            preload={i === 0}
            className="h-[82vw] w-auto max-w-none shrink-0 snap-start md:h-auto md:w-full"
          />
        ))}
      </div>
      {/* The right half: black on white, the title a big window through the white to the sea,
          and under it the price bar, black with windows of its own (BandWindows; black boxes
          until the windows are cut). The white and the black are layers of their own
          (data-cut), so the cut leaves the text alone.

          Each window is cut out of a layer that moves with it, so the windows stay put while
          the page scrolls. On wide screens the bar, which matters most, is pinned to the bottom
          and the text pinned above it, exactly a screen less the bar (its padding and its
          text) tall, so between them they cover the half with nothing behind either. Text too
          long for that scrolls inside its own box rather than running on under the bar; the
          white scrolls with it. On a phone the bar ends the page rather than being pinned over
          the text, which would show through its windows. */}
      <div className="flex flex-1 flex-col text-black">
        {/* The text's pinning stays within this, above the bar: past the end of the photos,
            where the page goes on to the footer, it leaves with the bar instead of sliding
            down over it. */}
        <div className="flex flex-1 flex-col">
          <div
            data-band
            className="group flex flex-1 flex-col md:sticky md:top-0 md:h-[calc(100dvh-3rem-min(8rem,calc(11vw-24px)))] md:flex-none md:overflow-y-auto md:[scrollbar-width:none]"
          >
            <div className="relative isolate flex-1 p-6 md:p-10">
              <div data-cut className="absolute inset-0 -z-10 bg-white" />
              {/* Back to the list, above the title: an arrow on the white, then a window like the
                  title's, white on the sea. The whole is the link: hovering fills the window
                  white with the text black, as everywhere else, and draws the arrow back. */}
              <Link
                href="/buy"
                className="group/back mb-4 inline-flex items-center text-xl leading-none md:mb-6 md:text-2xl"
              >
                {/* The font has no arrow, so this draws one in its manner: as tall as its
                    capitals, round-ended strokes about as thick as its letters'. */}
                <svg
                  viewBox="0 0 26 18"
                  aria-hidden="true"
                  className="mr-[0.3em] h-[0.72em] w-auto transition-transform duration-300 group-hover/back:-translate-x-[0.2em]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M24.5 9H2.5M9.5 2 2.5 9l7 7" />
                </svg>
                <span
                  data-window
                  className="bg-black px-2 py-1 text-white transition-colors duration-300 group-data-windows:bg-transparent group-hover/back:bg-white group-hover/back:text-black group-hover/back:group-data-windows:bg-white"
                >
                  Buy Vulvatorious
                </span>
              </Link>
              {/* As big as the column takes for the band's name, the longest word (about 7.3em). */}
              <h1 className="-mx-2 text-[min(3rem,12vw)] md:text-[min(8rem,calc(6.8vw-14px))] leading-[0.95] wrap-break-word text-white">
                <span
                  data-window
                  className="bg-black px-2 box-decoration-clone group-data-windows:bg-transparent"
                >
                  {/* relative: painted after every line's box, so no line's box covers the line
                    above (the lines overlap a little). */}
                  <span className="relative">{product.title}</span>
                </span>
              </h1>
              {product.description ? (
                <p className="mt-6 whitespace-pre-line text-lg">
                  {product.description}
                </p>
              ) : null}
              {product.options.length ? (
                <div className="mt-6 text-lg">
                  {product.optionsTitle}:{" "}
                  {product.options.map((option) => (
                    <span
                      key={option.title}
                      className={`mr-3 ${option.quantityAvailable === 0 ? "line-through opacity-50" : ""}`}
                      title={
                        option.quantityAvailable === 0 ? "Sold out" : undefined
                      }
                    >
                      {option.title}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {/* mt-auto puts it at the end of the column, so it stops where the photos end. Price and
            Buy are as big as the half-width column takes: the pair is about 4.4em wide, in a
            column of 50vw less padding and gap, up to 8rem. */}
        {soldOut ? (
          // Sold out: no price and no link, a huge Sold out in a window where the price would be.
          <div data-band className={bar}>
            <div data-cut className="absolute inset-0 -z-10 bg-black" />
            <span data-window className={`${big} px-2`}>
              Sold out
            </span>
          </div>
        ) : (
          // The whole bar is the link, to the item on Bandcamp, where the buying happens for
          // now. Hovering it fills the price's and Buy's windows white with the text black, as
          // hovering a band on the list does.
          <a
            data-band
            href={product.url}
            target="_blank"
            className={`group/buy ${bar}`}
          >
            <div data-cut className="absolute inset-0 -z-10 bg-black" />
            {/* Buy where the name is on the list, the price on the right as there. */}
            <span data-window className={`${big} ${hoverWhite} px-2`}>
              Buy
            </span>
            <span
              data-window
              className={`${big} ${hoverWhite} px-2 tabular-nums shrink-0`}
            >
              {formatPrice(product.price)}
            </span>
          </a>
        )}
      </div>
      <BandWindows />
    </>
  );
}
