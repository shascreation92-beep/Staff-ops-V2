import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clearAllRateLimits } from "@/lib/security";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { success: false, error: "This setup endpoint has been disabled for security." },
    { status: 403 }
  );
}
