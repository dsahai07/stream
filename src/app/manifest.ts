import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Streamline",
    short_name: "Streamline",
    description: "Your own little cinema. Movies, TV and AirPlay.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#08090B",
    theme_color: "#08090B",
    orientation: "any",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
