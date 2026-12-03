import { NextRequest, NextResponse } from "next/server";
import { reportTamperViolationAction } from "@/app/actions/telemetry";
import { getServerAuthSession } from "@/lib/auth-helpers";

export async function POST(req: NextRequest) {
  try {
    let body: any = {};
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      body = await req.json();
    } else {
      const text = await req.text();
      try {
        body = JSON.parse(text);
      } catch {
        body = { reason: text || "Tab closed or monitoring stopped while On Duty" };
      }
    }

    const session = await getServerAuthSession();
    const secretToken = req.headers.get("x-staffops-token") || body.secretToken;
    const expectedToken = process.env.STAFFOPS_SECRET_TOKEN;
    const hasValidAgentToken = Boolean(expectedToken && secretToken && secretToken === expectedToken);

    if (!session?.user && !hasValidAgentToken) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const result = await reportTamperViolationAction({
      reason: body.reason || "Screen monitoring stopped unexpectedly while On Duty.",
      details: body.details,
      targetUserId: hasValidAgentToken ? body.userId : session?.user?.id,
      secretToken: hasValidAgentToken ? secretToken : undefined
    });

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("API /api/telemetry/tamper error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
