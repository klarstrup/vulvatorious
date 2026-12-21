import type { Metadata } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import BG from "../assets/backdrop.png";
import { GhostSquid } from "./ghost-squid";
import "./globals.css";
import { MarineSnow } from "./marine-snow";
import { siteUrl } from "./site";
import { WaterLight } from "./water-light";

const avariaLibreLocal = localFont({
  src: "../public/avaria-libre-400.woff2",
  weight: "400",
  display: "block",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  // The production domain is the canonical copy; the site is also reachable at its
  // vercel.app address, which search engines would otherwise treat as a duplicate.
  alternates: { canonical: "/" },
  title: "Vulvatorious",
  description: "Vulvatorious",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full antialiased`}>
      <body
        className={`min-h-full flex flex-col text-white bg-black p-10 ${avariaLibreLocal.className}`}
      >
        {/* Clipped, so the backdrop's oversized layers never make the page wider than the screen
            (iOS Safari would zoom the whole page out to fit them). */}
        <div className="fixed inset-0 -z-10 overflow-hidden @container-size">
          <Image
            src={BG}
            alt=""
            fill
            // Covering the screen, the square photo is as wide as the screen's longer side.
            sizes="100vmax"
            quality={100}
            placeholder="blur"
            preload
            className="object-cover"
          />
          <GhostSquid />
          <WaterLight />
          <MarineSnow backdropWidth={BG.width} backdropHeight={BG.height} />
        </div>
        {children}
      </body>
    </html>
  );
}
