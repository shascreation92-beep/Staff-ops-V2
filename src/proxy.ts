import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function proxy(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET || "staffops-v2-local-dev-secret-key-9090",
  });

  if (!token) {
    const signInUrl = new URL("/auth/signin", req.url);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(signInUrl);
  }

  const path = req.nextUrl.pathname;

  // If user is pending and trying to access app pages, redirect to pending
  if (token.status === "PENDING" && path !== "/pending") {
    return NextResponse.redirect(new URL("/pending", req.url));
  }

  // If user is approved and trying to access pending, redirect to dashboard
  if (token.status === "APPROVED" && path === "/pending") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // Role checking
  if (path.startsWith("/audit-logs") && token.role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (path.startsWith("/settings") && !["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(token.role as string)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (path.startsWith("/announcements") && !["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(token.role as string)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (path.startsWith("/companies") && token.role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (path.startsWith("/system-health") && !["SUPER_ADMIN", "IT_DEPARTMENT", "COMPANY_OWNER"].includes(token.role as string)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/accounts/:path*",
    "/announcements/:path*",
    "/associates-requests/:path*",
    "/attendance/:path*",
    "/audit-logs/:path*",
    "/chat-space/:path*",
    "/companies/:path*",
    "/feedback/:path*",
    "/it-accounts-parser/:path*",
    "/it-management/:path*",
    "/it-operational-logs/:path*",
    "/leave-requests/:path*",
    "/live-team-operations/:path*",
    "/master-accounts-pool/:path*",
    "/my-team/:path*",
    "/pending",
    "/personal-notes/:path*",
    "/screen-telemetry/:path*",
    "/settings/:path*",
    "/special-requests/:path*",
    "/system-health/:path*",
    "/team-leads/:path*",
    "/team-live-roster/:path*",
    "/team-performance-stats/:path*",
    "/uk-market-trends/:path*",
    "/user-directory/:path*",
    "/workstation-telemetry/:path*"
  ],
};
