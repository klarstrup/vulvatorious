import { cacheLife } from "next/cache";
import Image from "next/image";
import { Fragment } from "react";
import vulvaVLogo from "../public/vulvatorious_v_logo.png";
import { Songkick } from "./songkick";

// Songkick's start.date is the show's local calendar date (YYYY-MM-DD).
const todayInCopenhagen = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" });
const formatShowDate = (date: string) =>
  new Date(date).toLocaleDateString("da", { timeZone: "UTC" });

const logoSizes = "(max-width: 533px) 75vw, 400px";

export default async function Home() {
  "use cache";
  // With Cache Components, fetch's next.revalidate is ignored; cacheLife sets the lifetime.
  cacheLife("hours");

  const nextShowsList: Songkick.Event[] | undefined = await fetch(
    `https://api.songkick.com/api/3.0/artists/10189431-vulvatorious/calendar.json?apikey=${process.env.SONGKICK_APIKEY}`,
  )
    .then((res) => res.json())
    .then((res) => res.resultsPage?.results?.event);
  const nextShowsWithTicketLink = nextShowsList?.[0]?.uri
    ? await Promise.all(
        nextShowsList.map((show) =>
          Promise.all([
            fetch(
              `https://api.songkick.com/api/3.0/events/${show.id}.json?apikey=${process.env.SONGKICK_APIKEY}`,
            )
              .then((res) => res.json())
              .then(
                (res) =>
                  res.resultsPage?.results?.event as
                    | Songkick.EventDetails
                    | undefined,
              ),
            fetch(show.uri)
              .then((r) => r.text())
              .then((html) => {
                const path = html.match(/(\/tickets\/[0-9]+\?)/)?.[1];
                return path
                  ? new URL(path, "https://www.songkick.com").href
                  : null;
              }),
          ]),
        ),
      )
    : [];

  return (
    <div className="w-full h-full flex-1 flex flex-col items-center justify-center">
      <div className="flex w-full flex-row-reverse items-center justify-evenly flex-wrap">
        <div
          className="relative w-[75vw] max-w-100 self-start"
          style={{ aspectRatio: `${vulvaVLogo.width} / ${vulvaVLogo.height}` }}
        >
          <Image
            src={vulvaVLogo}
            alt=""
            sizes={logoSizes}
            preload
            fetchPriority="high"
            style={{ filter: "blur(60px)", width: "100%", height: "auto" }}
            className="absolute inset-0"
          />
          <Image
            src={vulvaVLogo}
            alt=""
            sizes={logoSizes}
            loading="eager"
            style={{ filter: "blur(30px)", width: "100%", height: "auto" }}
            className="absolute inset-0"
          />
          <Image
            src={vulvaVLogo}
            alt="Vulvatorious"
            sizes={logoSizes}
            loading="eager"
            style={{ filter: "invert(1)", width: "100%", height: "auto" }}
            className="absolute inset-0"
          />
        </div>
        {nextShowsWithTicketLink.length ? (
          <div
            className="text-3xl text-center my-[4vh] flex-col flex gap-8"
            style={{
              textShadow:
                "0 0 2.5vh rgba(0, 0, 0, 1), 0 0 2.5vw rgba(0, 0, 0, 1)",
            }}
          >
            {nextShowsWithTicketLink.map(([nextShow, ticketLink]) =>
              nextShow ? (
                <div key={nextShow.id} className="flex flex-col">
                  <a target="_blank" href={nextShow.uri} className="text-6xl">
                    <time
                      title={[nextShow.start.date, nextShow.start.time]
                        .filter(Boolean)
                        .join(" ")}
                      dateTime={
                        nextShow.start.datetime ?? nextShow.start.date
                      }
                    >
                      {nextShow.start.date === todayInCopenhagen()
                        ? "today"
                        : formatShowDate(nextShow.start.date)}
                    </time>
                  </a>
                  <a
                    className="text-3xl leading-none"
                    target="_blank"
                    href={
                      nextShow.venue?.website ||
                      `https://maps.google.com/maps?q=${
                        (nextShow.venue && nextShow.venue.displayName) ||
                        nextShow.location.city
                      }`
                    }
                  >
                    <span>
                      {nextShow.series?.displayName ||
                        (nextShow.venue.id && nextShow.venue.displayName) ||
                        nextShow.location.city}
                    </span>
                    {(nextShow.series?.displayName ||
                      (nextShow.venue.id && nextShow.venue.displayName)) &&
                    !String(
                      nextShow.series?.displayName ||
                        (nextShow.venue.id && nextShow.venue.displayName),
                    ).includes(nextShow.venue.city.displayName) ? (
                      <>, {nextShow.venue.city.displayName}</>
                    ) : null}
                  </a>
                  {nextShow.performance.length > 1 &&
                  nextShow.performance.some(
                    (p) => p.displayName !== "Vulvatorious",
                  ) &&
                  !nextShow.series?.displayName.includes("Festival") ? (
                    <div className="text-lg leading-none">
                      with{" "}
                      <span>
                        {nextShow.performance
                          .filter((p) => p.displayName !== "Vulvatorious")
                          .map((p, i, arr) => (
                            <Fragment key={p.artist.id}>
                              {i === arr.length - 1 && arr.length > 1 ? (
                                <> and </>
                              ) : i ? (
                                <>, </>
                              ) : null}
                              <a target="_blank" href={p.artist.uri}>
                                {p.displayName.replace(" (DK)", "")}
                              </a>
                            </Fragment>
                          ))}
                      </span>
                    </div>
                  ) : null}
                  {ticketLink ? (
                    <a
                      target="_blank"
                      className="leading-none"
                      href={ticketLink}
                      style={{ fontSize: "1.25em" }}
                    >
                      Get tickets
                    </a>
                  ) : null}
                </div>
              ) : null,
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
