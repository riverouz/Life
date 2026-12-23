import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "life: the two of you",
    short_name: "Life",
    description: "One app for the two of you, up to the wedding and after.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#d8ecfb",
    theme_color: "#d8ecfb",
    categories: ["health", "lifestyle", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Chat", url: "/chat" },
      { name: "Play", url: "/play" },
      { name: "My day", url: "/day" },
      { name: "Journey", url: "/journey" },
      { name: "Plan", url: "/plan" },
    ],
  };
}
