import { NextRequest, NextResponse } from "next/server";
import { getPausedUserIds } from "@/app/actions/telemetry";
import { getServerAuthSession } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerAuthSession();
    const token = req.headers.get("x-staffops-token");
    const expectedToken = process.env.STAFFOPS_SECRET_TOKEN;
    const isAgent = Boolean(expectedToken && token && token === expectedToken);

    if (!session?.user && !isAgent) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId") || searchParams.get("user");
    const isAdmin = Boolean(session?.user && ["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(session.user.role));

    const pausedSet = await getPausedUserIds();

    if (requestedUserId) {
      if (!isAgent && !isAdmin && requestedUserId !== session?.user?.id) {
        return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
      }
      const isPaused = pausedSet.has(requestedUserId);
      return NextResponse.json({
        success: true,
        userId: requestedUserId,
        isPaused,
        status: isPaused ? "PAUSED_BY_ADMIN" : "ACTIVE",
        message: isPaused ? "Screen telemetry is paused by admin." : "Screen telemetry is active."
      });
    }

    if (!isAgent && !isAdmin) {
      const selfId = session!.user.id;
      const isPaused = pausedSet.has(selfId);
      return NextResponse.json({
        success: true,
        userId: selfId,
        isPaused,
        status: isPaused ? "PAUSED_BY_ADMIN" : "ACTIVE"
      });
    }

    return NextResponse.json({
      success: true,
      pausedUserIds: Array.from(pausedSet)
    });
  } catch (err: any) {
    console.error("API /api/telemetry/status error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
