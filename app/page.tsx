import { cacheLife } from "next/cache";
import Image from "next/image";
import { Fragment } from "react";
import vulvaVLogo from "../public/vulvatorious_v_logo.png";
import { jsonLd, musicEvent } from "./event-schema";
import {
  getUpcomingShows,
  otherPerformers,
  showDates,
  statusLabel,
  venueLink,
} from "./shows";

// Show dates are local calendar dates (YYYY-MM-DD), so "today" is judged in Copenhagen.
const todayInCopenhagen = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" });
// Seconds until the next midnight in Copenhagen, when "today" moves on.
const secondsUntilCopenhagenMidnight = () => {
  const [h, m, s] = new Date()
    .toLocaleTimeString("en-GB", {
      timeZone: "Europe/Copenhagen",
      hour12: false,
    })
    .split(":")
    .map(Number);
  return 86400 - ((h % 24) * 3600 + m * 60 + s);
};

const logoSizes = "(max-width: 533px) 75vw, 400px";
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
    // Spans the full screen width (cancelling the body's side padding) and clips sideways there,
    // so the logo's shadow can drift off-screen without making the page wider than the screen
    // (iOS Safari would zoom the whole page out to fit it).
    <main className="-mx-10 px-10 overflow-x-clip h-full flex-1 flex flex-col items-center justify-center">
      <div className="flex w-full flex-row-reverse items-center justify-evenly flex-wrap">
        <div
          className="relative w-[75vw] max-w-100 self-start"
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
                filter: `blur(${blur}px)`,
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
        {shows.length ? (
          <div
            className="text-3xl text-center my-[4vh] flex-col flex gap-8 wrap-anywhere"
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
                    className={off ? "text-6xl line-through" : "text-6xl"}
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
                      {!show.endDate && show.date === todayInCopenhagen()
                        ? "today"
                        : showDates(show).map((part, i) => (
                            <Fragment key={i}>
                              {i ? <wbr /> : null}
                              {part}
                            </Fragment>
                          ))}
                    </time>
                  </a>
                  {off ? (
                    <div className="text-2xl leading-none">{off}</div>
                  ) : null}
                  <a
                    className="text-3xl leading-none"
                    target="_blank"
                    href={venueLink(show)}
                  >
                    <span>{title || show.city}</span>
                    {title &&
                    show.venue.city &&
                    !title.includes(show.venue.city) ? (
                      <>, {show.venue.city}</>
                    ) : null}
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
                            <a target="_blank" href={p.uri}>
                              {p.name.replace(" (DK)", "")}
                            </a>
                          </Fragment>
                        ))}
                      </span>
                    </div>
                  ) : null}
                  {show.ticketLink && !off ? (
                    <a
                      target="_blank"
                      className="leading-none"
                      href={show.ticketLink}
                      style={{ fontSize: "1.25em" }}
                    >
                      Get tickets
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
      </div>
    </main>
  );
}
