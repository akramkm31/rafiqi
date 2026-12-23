import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Rafiqi — رفيقي",
    short_name: "My Rafiqi",
    description: "Du jour où tu es admis jusqu'au diplôme, My Rafiqi t'accompagne.",
    start_url: "/accueil",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#007A78",
    id: "/accueil",
    scope: "/",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
