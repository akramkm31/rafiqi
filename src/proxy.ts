import { NextResponse, type NextRequest } from "next/server";
import { cspFor } from "@/lib/csp";

/**
 * Content Security Policy of the pages. Each answer has its own nonce, which Next puts on its scripts: a script that
 * someone managed to write in a page has none and does not run. RAFIQI_CSP=report only reports (docs/SECURITY.md).
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = cspFor(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp); // Next reads the nonce from here
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(process.env.RAFIQI_CSP === "report" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [{
    source: "/((?!api/|_next/static|_next/image|.*\\.(?:png|jpg|jpeg|svg|webp|ico|js|mjs|css|mp4|wasm|gz|json|txt|xml|webmanifest|woff2)$).*)",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
