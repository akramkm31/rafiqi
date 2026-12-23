import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** The public pages worth finding in a search engine. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/partenaires", "/urgence", "/inscription", "/connexion"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
