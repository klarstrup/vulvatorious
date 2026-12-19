import type { Metadata } from "next";
import { Averia_Libre } from "next/font/google";
import Image from "next/image";
import BG from "../public/backdrop.png";
import "./globals.css";
import { GhostSquid } from "./ghost-squid";
import { MarineSnow } from "./marine-snow";
import { WaterLight } from "./water-light";
import { siteUrl } from "./site";

const averiaLibre = Averia_Libre({ weight: "400", display: "block" });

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
        className={`min-h-full flex flex-col text-white bg-black p-10 ${averiaLibre.className}`}
      >
        {/* Clipped, so the backdrop's oversized layers never make the page wider than the screen
            (iOS Safari would zoom the whole page out to fit them). */}
        <div className="fixed inset-0 -z-10 overflow-hidden [container-type:size]">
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
