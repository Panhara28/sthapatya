import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/dict";

/**
 * Locale routing. English lives at unprefixed URLs (/lesson/cdn) and is served from
 * app/[lang] via an internal rewrite to /en/...; Khmer lives at /km/... .
 * A saved Khmer preference sends unprefixed visits to the /km version.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/km" || pathname.startsWith("/km/")) return NextResponse.next();

  // Canonical English URLs have no prefix.
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url);
  }

  if (request.cookies.get(LOCALE_COOKIE)?.value === "km") {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/km" : `/km${pathname}`;
    return NextResponse.redirect(url);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/en${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip Next internals, API routes and anything with a file extension (favicon, fonts, images).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
