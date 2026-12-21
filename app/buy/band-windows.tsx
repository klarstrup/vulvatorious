"use client";

import { useEffect } from "react";

/**
 * Cuts a window through the photos of every merch band (`data-band`) behind each line of
 * its name and its price (`data-window`), so the sea behind the page shows through there
 * instead of a black box. Other layers can be cut the same way by marking them `data-cut`,
 * as the white and black of the item page are. The cut is made again when things change
 * size, not as the page scrolls (that would lag behind the scrolling), so a window has to be
 * cut from a layer that moves with it.
 *
 * CSS cannot cut the shape of other elements out of an element, so this measures the text's
 * boxes, a box to each line, and masks those rectangles out of each photo. The mask goes on
 * each photo rather than on a wrapper around them, because a masked wrapper is a group of
 * its own and a sold-out photo would then blend only inside it, not with the sea. Until this
 * has run (or without JavaScript) the text keeps its black boxes.
 */
export function BandWindows() {
  useEffect(() => {
    const bands = [...document.querySelectorAll<HTMLElement>("[data-band]")];

    const cut = () => {
      for (const band of bands) {
        const boxes = [
          ...band.querySelectorAll<HTMLElement>("[data-window]"),
        ].flatMap((element) => Array.from(element.getClientRects()));
        for (const target of band.querySelectorAll<HTMLElement>(
          // Not the pictures in the windows, like the shop footer's V.
          "img:not([data-window] img), [data-cut]",
        )) {
          const at = target.getBoundingClientRect();
          const holes = boxes.filter(
            (box) =>
              box.right > at.left &&
              box.left < at.right &&
              box.bottom > at.top &&
              box.top < at.bottom,
          );
          // The whole photo, less (subtract) every hole added together. The first layer is the
          // top one, composited with the ones under it.
          const layers = [
            { position: "0 0", size: "100% 100%", composite: "subtract" },
            ...holes.map((box) => ({
              position: `${box.left - at.left}px ${box.top - at.top}px`,
              size: `${box.width}px ${box.height}px`,
              composite: "add",
            })),
          ];
          const style = target.style;
          if (holes.length === 0) {
            style.removeProperty("mask-image");
            continue;
          }
          const list = (pick: (layer: (typeof layers)[number]) => string) =>
            layers.map(pick).join(", ");
          style.setProperty(
            "mask-image",
            list(() => "linear-gradient(#000 0 0)"),
          );
          style.setProperty("mask-repeat", "no-repeat");
          style.setProperty(
            "mask-position",
            list((layer) => layer.position),
          );
          style.setProperty(
            "mask-size",
            list((layer) => layer.size),
          );
          style.setProperty(
            "mask-composite",
            list((layer) => layer.composite),
          );
        }
        band.dataset.windows = "";
      }
    };

    cut();
    // Again whenever a band or the block around its text changes size (the screen is resized,
    // or the name wraps differently), and once the fonts are in. The text itself is inline,
    // which a ResizeObserver does not follow.
    const observer = new ResizeObserver(() => cut());
    for (const band of bands) {
      observer.observe(band);
      for (const text of band.querySelectorAll("[data-window]")) {
        if (text.parentElement) observer.observe(text.parentElement);
      }
    }
    void document.fonts.ready.then(() => cut());

    return () => observer.disconnect();
  }, []);

  return null;
}
