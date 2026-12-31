import { NextResponse, type NextRequest } from "next/server";
import { cspFor } from "@/lib/csp";

/**
 * Content Security Policy of the pages. Each answer has its own nonce, which Next puts on its scripts: a script that
 * someone managed to write in a page has none and does not run. RAFIQI_CSP=report only reports (docs/SECURITY.md).
 */
export function proxy(request: NextRequest) {
  // The revision assistant published on its own, before the rest of My Rafiqi: every page leads to it (docs/revision.md).
  const alone = process.env.REVISION_SEULE === "1";
  // Its own two routes never pass here (see the matcher): the others belong to My Rafiqi and are closed on that site.
  if (request.nextUrl.pathname.startsWith("/api/")) return alone ? NextResponse.json({ error: "not_found" }, { status: 404 }) : NextResponse.next();
  if (alone && request.nextUrl.pathname !== "/revision") return NextResponse.redirect(new URL("/revision", request.nextUrl), 307);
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
  }, {
    // The files of the courses are larger than what Next lets a proxy read (10 MB): those routes stay out.
    source: "/api/((?!revision/tuteur$|revision/acces$).*)",
  }],
};
