import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rafiqi — رفيقي",
    short_name: "Rafiqi",
    description: "Du jour où tu es admis jusqu'au diplôme, Rafiqi t'accompagne.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#007A78",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
