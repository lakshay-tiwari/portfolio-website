import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";

  // Enforce canonical apex domain (www.lakshya-tiwari.dev -> https://lakshya-tiwari.dev)
  if (host.toLowerCase().startsWith("www.lakshya-tiwari.dev")) {
    const canonicalUrl = new URL(`${pathname}${search}`, "https://lakshya-tiwari.dev");
    return NextResponse.redirect(canonicalUrl, 308);
  }

  if (pathname === "/for-agents") {
    const accept = request.headers.get("accept") || "";
    // If an AI agent or automated client explicitly asks for markdown or plain text
    if (
      accept.includes("text/markdown") ||
      (accept.includes("text/plain") && !accept.includes("text/html"))
    ) {
      return NextResponse.rewrite(new URL("/for-agents.md", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
