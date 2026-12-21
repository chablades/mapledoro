import { NextResponse, type NextRequest } from "next/server";

const MAINTENANCE_PATH = "/maintenance";

export function proxy(request: NextRequest) {
  // Off by default. Set MAINTENANCE_MODE=1 in the host's environment to take the
  // site down; remove it to bring the site back.
  if (process.env.MAINTENANCE_MODE !== "1") return NextResponse.next();

  if (request.nextUrl.pathname === MAINTENANCE_PATH) return NextResponse.next();

  // Rewrite rather than redirect, so the visitor keeps the URL they asked for and
  // a bookmarked tool page works again the moment maintenance ends.
  return NextResponse.rewrite(new URL(MAINTENANCE_PATH, request.url));
}

/** Pages only. The API, Next's build output and any file-extension request (/icons/doro.png,
 *  /favicon.ico, the public/ trees) must keep working while the site is down, since the
 *  maintenance page itself needs them, and without a matcher this would also run on every
 *  script, image and data file of every visit just to read the flag above. */
export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
