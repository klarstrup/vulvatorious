import Image from "next/image";
import Link from "next/link";
import vulvaVLogo from "../../assets/vulvatorious_v_logo.png";

// The V at the bottom of the shop's pages, leading home: a black band like the price bar, the
// white V in a window cut through it to the sea (BandWindows; until it is cut the V is on the
// black). Hovering fills the window white with the V black, as the bar's Buy and price do.
export function BuyFooter() {
  return (
    <footer
      data-band
      className="relative isolate flex justify-center py-10 md:py-16"
    >
      <div data-cut className="absolute inset-0 -z-10 bg-black" />
      <Link
        href="/"
        data-window
        className="group p-3 transition-colors duration-300 hover:bg-white md:p-4"
      >
        <Image
          src={vulvaVLogo}
          alt="Vulvatorious"
          sizes="(min-width: 768px) 160px, 96px"
          className="h-auto w-24 invert transition-[filter] duration-300 group-hover:invert-0 md:w-40"
        />
      </Link>
    </footer>
  );
}
