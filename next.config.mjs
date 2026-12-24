/* Plain JavaScript and the webpack build on purpose: the Hostinger server's Linux is too old for
   Next's native compiler (needs glibc 2.29), so Turbopack and a TypeScript config fail there. */

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        // Not includeSubDomains: other sites live under gosto.online and nobody has checked them all for HTTPS.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // The app itself needs these three: card scanner, voice input, map.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
        // The least for every answer, files included. Pages also get the full policy with a nonce: src/proxy.ts.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      ],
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
};

export default nextConfig;
