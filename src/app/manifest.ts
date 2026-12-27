import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mahi's 2027",
    short_name: "Mahi 2027",
    description:
      "Mahi's personal all-in-one life planner for January 1, 2027 – December 31, 2027.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f0",
    theme_color: "#131a2e",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
