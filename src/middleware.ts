import { NextResponse, type NextRequest } from "next/server";

const STATE_CHANGING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/**
 * Defense-in-depth CSRF protection:
 * Verifies same-origin on state-changing browser API requests (exempting HMAC-signed provider webhooks).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/webhooks/") &&
    STATE_CHANGING_METHODS.has(request.method)
  ) {
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CSRF_ORIGIN_MISMATCH",
            message: "Cross-site state-changing API requests are not permitted.",
          },
        },
        { status: 403 }
      );
    }

    const originHeader = request.headers.get("origin");
    if (originHeader) {
      const requestOrigin = request.nextUrl.origin;
      const hostHeader = request.headers.get("host");
      try {
        const originUrl = new URL(originHeader);
        const matchesNextOrigin = originUrl.origin === requestOrigin;
        const matchesHost = Boolean(hostHeader && originUrl.host === hostHeader);
        if (!matchesNextOrigin && !matchesHost) {
          return NextResponse.json(
            {
              ok: false,
              error: {
                code: "CSRF_ORIGIN_MISMATCH",
                message: "Request Origin header does not match this application.",
              },
            },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "CSRF_ORIGIN_INVALID",
              message: "Malformed Origin header.",
            },
          },
          { status: 403 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
