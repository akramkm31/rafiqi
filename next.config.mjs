/* Plain JavaScript and the webpack build on purpose: the Hostinger server's Linux is too old for
   Next's native compiler (needs glibc 2.29), so Turbopack and a TypeScript config fail there. */

// The host offers HTTP/3, which nearly stops on some networks (measured 2026-12-30: films stuck for 25 s, 3 s without it).
const stayOnHttp2 = { key: "Alt-Svc", value: "clear" };

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        // Covers names under rafiqi.gosto.online only, never gosto.online or its other sites. Checked 2026-12-25:
        // www answers in HTTPS with a valid certificate; ftp has no web page. A new name here needs HTTPS from day one.
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // The app itself needs these three: card scanner, voice input, map.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
        // The least for every answer, files included. Pages also get the full policy with a nonce: src/proxy.ts.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      ],
    }, {
      // The home page is always asked again, so nobody keeps an old one. Its styles and scripts have a version in their address.
      source: "/",
      headers: [{ key: "Cache-Control", value: "no-cache, must-revalidate" }, stayOnHttp2],
    }, {
      source: "/day/:folder(app|brand|film|services|js|fonts)/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800" }, stayOnHttp2],
    }, {
      // The films of the dashboard. A changed film gets a new number at the end of its address (?v=2 in film/engine/kit.js, FilmFirst.tsx, film/day.mjs).
      source: "/film/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800" }, stayOnHttp2],
    }];
  },
  async rewrites() {
    // The home page is a page of its own in public/day (plain HTML, CSS and JavaScript), not a React page.
    return { beforeFiles: [{ source: "/", destination: "/day/index.html" }] };
  },
  async redirects() {
    return [{ source: "/dashboard", destination: "/accueil", permanent: false }];
  },
  experimental: {
    // Server Actions behind the host's reverse proxy.
    // The largest form is a team reply (2,000 characters): no action takes a file.
    serverActions: { allowedOrigins: ["rafiqi.gosto.online"], bodySizeLimit: "100kb" },
  },
};

export default nextConfig;
