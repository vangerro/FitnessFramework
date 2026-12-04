import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FitnessFramework",
    short_name: "Fitness",
    description: "Log weight, circumference, and workouts",
    start_url: "/tracking",
    scope: "/",
    display: "standalone",
    background_color: "#03A6FD",
    theme_color: "#03A6FD",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
