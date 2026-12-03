import { NextRequest, NextResponse } from "next/server";
import { uploadScreenshotAction } from "@/app/actions/telemetry";
import { z } from "zod";

const screenshotSchema = z.object({
  base64Image: z.string().min(20),
  dutyStatus: z.string().max(50).optional(),
  isIdle: z.boolean().optional(),
  source: z.string().max(50).optional(),
  userId: z.string().max(255).optional(),
  secretToken: z.string().max(255).optional(),
  agentVersion: z.string().max(50).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parsed = screenshotSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid screenshot payload" }, { status: 400 });
    }
    const result = await uploadScreenshotAction(parsed.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ 
      success: true, 
      snapshotId: result.snapshotId, 
      imageUrl: result.imageUrl,
      pendingCommands: result.pendingCommands || []
    });
  } catch (err: any) {
    console.error("API /api/telemetry/screenshot error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
