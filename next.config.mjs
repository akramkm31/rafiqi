/* Plain JavaScript and the webpack build on purpose: the Hostinger server's Linux is too old for
   Next's native compiler (needs glibc 2.29), so Turbopack and a TypeScript config fail there. */

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [{ source: "/dashboard", destination: "/accueil", permanent: false }];
  },
  experimental: {
    // Server Actions behind the host's reverse proxy.
    serverActions: { allowedOrigins: ["rafiqi.gosto.online"] },
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
