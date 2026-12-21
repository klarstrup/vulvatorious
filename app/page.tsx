import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import vulvaVLogo from "../assets/vulvatorious_v_logo.png";
import { secondsUntilCopenhagenMidnight, todayInCopenhagen } from "./dates";
import { jsonLd, musicEvent } from "./event-schema";
import {
  getUpcomingShows,
  otherPerformers,
  showDates,
  statusLabel,
  venueLink,
} from "./shows";

// 75vw on phones, then 25rem: 400px, growing with the root font size past 1440px (globals.css)
// until it stops at 700px.
const logoSizes =
  "(max-width: 533px) 75vw, (max-width: 1440px) 400px, (max-width: 2520px) 27.8vw, 700px";
// The logo's shadow: blurred dark copies under it that follow the water light (globals.css).
// reach scales how far each one is thrown; the sharp one only shows when the light surges.
const LOGO_SHADOWS = [
  { blur: 60, reach: 1 },
  { blur: 30, reach: 0.5 },
  { blur: 10, reach: 0.8, sharp: true },
];

export default async function Home() {
  "use cache";
  const upcoming = await getUpcomingShows();
  // With Cache Components, fetch's next.revalidate is ignored; cacheLife sets the lifetime.
  if (upcoming) {
    // Refresh hourly, and never serve this render past midnight: it decides which show is
    // "today", and a stale-while-revalidate copy would hand the day's first visitor
    // yesterday's page. (expire has to be at least 5 minutes to stay prerenderable.)
    const expire = Math.max(300, secondsUntilCopenhagenMidnight());
    cacheLife({ stale: 300, revalidate: Math.min(3600, expire - 60), expire });
  } else {
    // If Songkick failed, retry within minutes instead of hiding the shows for an hour.
    cacheLife("minutes");
  }
  const shows = upcoming ?? [];

  return (
    // Clips sideways, so the logo's shadow can drift off-screen without making the page wider
    // than the screen (iOS Safari would zoom the whole page out to fit it).
    <main className="px-10 py-10 overflow-x-clip h-full flex-1 flex flex-col items-center justify-center">
      <div className="flex-1 flex w-full flex-row-reverse items-center justify-evenly flex-wrap">
        <div
          className="relative w-[75vw] max-w-100"
          style={{ aspectRatio: `${vulvaVLogo.width} / ${vulvaVLogo.height}` }}
        >
          {LOGO_SHADOWS.map(({ blur, reach, sharp }) => (
            <Image
              key={blur}
              src={vulvaVLogo}
              alt=""
              sizes={logoSizes}
              loading="eager"
              style={{
                // In rem (the blur values are px at 16px), so it grows with the logo past 1440px.
                filter: `blur(${blur / 16}rem)`,
                width: "100%",
                height: "auto",
                ["--shadow-reach" as string]: reach,
              }}
              className={`follows-water-light logo-shadow ${sharp ? "logo-shadow-sharp " : ""}absolute inset-0`}
            />
          ))}
          <Image
            src={vulvaVLogo}
            alt="Vulvatorious"
            sizes={logoSizes}
            preload
            fetchPriority="high"
            style={{ filter: "invert(1)", width: "100%", height: "auto" }}
            className="absolute inset-0"
          />
        </div>
        {/* The left column, as tall as the page: the shows in the middle, the way to the shop
            at the bottom, apart from them. */}
        <div className="self-stretch flex flex-col items-center">
          {shows.length ? (
            <div
              className="text-3xl text-center my-auto flex-col flex gap-8 wrap-anywhere"
              style={{
                textShadow:
                  "0 0 2.5vh rgba(0, 0, 0, 1), 0 0 2.5vw rgba(0, 0, 0, 1)",
              }}
            >
              {shows.map((show) => {
                const title =
                  show.seriesName || (show.venue.id ? show.venue.name : null);
                const others = otherPerformers(show);
                const off = statusLabel(show);
                return (
                  <div key={show.id} className="flex flex-col">
                    <a
                      target="_blank"
                      href={show.uri}
                      // Up to 60px, smaller on phones so a date range like 4.–6.3.2027 keeps to one line
                      // in the column (the screen less 40px a side; such a date is about 5.4em).
                      className={`group text-[min(3.75rem,calc((100vw-5rem)/5.5))] ${off ? "line-through" : ""}`}
                    >
                      <time
                        title={[
                          show.date,
                          show.time,
                          show.endDate && `– ${show.endDate}`,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        dateTime={show.datetime ?? show.date}
                      >
                        {/* A multi-day event shows its span: which day the band plays isn't known. */}
                        <HoverBox>
                          {!show.endDate && show.date === todayInCopenhagen()
                            ? "today"
                            : showDates(show).map((part, i) => (
                                // oxlint-disable-next-line react/no-array-index-key -- the two halves of one date
                                <Fragment key={i}>
                                  {i ? <wbr /> : null}
                                  {part}
                                </Fragment>
                              ))}
                        </HoverBox>
                      </time>
                    </a>
                    {off ? (
                      <div className="text-2xl leading-none">{off}</div>
                    ) : null}
                    <a
                      className="group text-3xl leading-none"
                      target="_blank"
                      href={venueLink(show)}
                    >
                      <HoverBox>
                        <span>{title || show.city}</span>
                        {title &&
                        show.venue.city &&
                        !title.includes(show.venue.city) ? (
                          <>, {show.venue.city}</>
                        ) : null}
                      </HoverBox>
                    </a>
                    {others.length > 0 &&
                    !show.seriesName?.includes("Festival") ? (
                      <div className="text-lg leading-none">
                        with{" "}
                        <span>
                          {others.map((p, i, arr) => (
                            <Fragment key={p.id}>
                              {i === arr.length - 1 && arr.length > 1 ? (
                                <> and </>
                              ) : i ? (
                                <>, </>
                              ) : null}
                              <a className="group" target="_blank" href={p.uri}>
                                <HoverBox>
                                  {p.name.replace(" (DK)", "")}
                                </HoverBox>
                              </a>
                            </Fragment>
                          ))}
                        </span>
                      </div>
                    ) : null}
                    {show.ticketLink && !off ? (
                      <a
                        target="_blank"
                        className="group leading-none"
                        href={show.ticketLink}
                        style={{ fontSize: "1.25em" }}
                      >
                        <HoverBox>Get tickets</HoverBox>
                      </a>
                    ) : null}
                  </div>
                );
              })}
              <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                  __html: jsonLd(shows.map(musicEvent)),
                }}
              />
            </div>
          ) : null}
          <Link
            href="/buy"
            // One line on phones too: "Buy Vulvatorious" is about 9.4em, in the column (the screen
            // less 40px a side).
            className={`group text-center text-[min(2.25rem,calc((100vw-5rem)/9.6))] md:text-5xl leading-none ${shows.length ? "mt-16" : "mt-auto"}`}
          >
            <HoverBox>Buy Vulvatorious</HoverBox>
          </Link>
        </div>
      </div>
    </main>
  );
}

// Hovering a link fills its text white with the text black, a box to each line, as on the shop
// pages; the black glow around the text goes while it is white. The text is a layer above the
// boxes, so a line's box never covers the line above (the lines overlap a little).
function HoverBox({ children }: { children: React.ReactNode }) {
  return (
    <span className="-mx-1 px-1 box-decoration-clone transition-colors duration-300 group-hover:bg-white group-hover:text-black group-hover:[text-shadow:none]">
      <span className="relative">{children}</span>
    </span>
  );
}
