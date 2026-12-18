// Vercel sets VERCEL_PROJECT_PRODUCTION_URL to the production domain, so a custom domain is picked up automatically.
export const siteUrl = new URL(
  `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "vulvatorious.vercel.app"}`,
);

export const BAND_NAME = "Vulvatorious";
export const SONGKICK_ARTIST_ID = "10189431-vulvatorious";
