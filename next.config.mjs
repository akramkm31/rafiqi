/* Plain JavaScript and the webpack build on purpose: the Hostinger server's Linux is too old for
   Next's native compiler (needs glibc 2.29), so Turbopack and a TypeScript config fail there. */

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // The app itself needs these three: card scanner, voice input, map.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
        // No other site may frame the app. Scripts are not restricted here: the OCR and the maps need their own review first.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        // Report-only first: violations show in the browser console and nothing is blocked.
        { key: "Content-Security-Policy-Report-Only", value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob: https://images.unsplash.com",
          "font-src 'self'",
          "connect-src 'self' data: blob:",
          "worker-src 'self' blob:",
          "frame-src https://www.google.com https://maps.google.com",
          "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
        ].join("; ") },
      ],
    }, {
      // Public pages only: the /equipe inbox keeps its own private rule.
      // Next's default lets the host's CDN keep a page for a year, and after a deploy
      // that old page asks for style and script files that no longer exist.
      source: "/:path((?!_next/|api/|equipe(?!/connexion)|.*\\.).*)",
      headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
    }];
  },
  async redirects() {
    return [{ source: "/dashboard", destination: "/accueil", permanent: false }];
  },
  experimental: {
    // Server Actions behind the host's reverse proxy.
    // The largest form is a team reply (2,000 characters): no action takes a file.
    serverActions: { allowedOrigins: ["rafiqi.gosto.online"], bodySizeLimit: "100kb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
