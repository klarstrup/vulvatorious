import type { Metadata } from "next";
import { Averia_Libre } from "next/font/google";
import Image from "next/image";
import BG from "../public/illustration_wo_squid.png";
import "./globals.css";
import { MarineSnow } from "./marine-snow";
import { WaterLight } from "./water-light";
import { siteUrl } from "./site";

const averiaLibre = Averia_Libre({ weight: "400", display: "block" });

export const metadata: Metadata = {
  metadataBase: siteUrl,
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
        <div className="fixed inset-0 -z-10">
          <Image
            src={BG}
            alt=""
            fill
            sizes="100vw"
            quality={100}
            placeholder="blur"
            preload
            className="object-cover"
          />
          <WaterLight />
          <MarineSnow backdropWidth={BG.width} backdropHeight={BG.height} />
        </div>
        {children}
      </body>
    </html>
  );
}
