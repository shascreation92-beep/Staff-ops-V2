import { NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { sanitizeInput } from "@/lib/security";
import { z } from "zod";

const pushSubscribeSchema = z.object({
  endpoint: z.string().url().refine((u) => u.startsWith("https://"), "HTTPS endpoint required"),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(256),
  }),
});

const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url(),
});

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawBody = await req.json();
    const parsed = pushSubscribeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subscription details" }, { status: 400 });
    }

    const endpoint = sanitizeInput(parsed.data.endpoint);
    const p256dh = sanitizeInput(parsed.data.keys.p256dh);
    const auth = sanitizeInput(parsed.data.keys.auth);

    // Upsert subscription
    await db.pushsubscription.upsert({
      where: { endpoint },
      update: {
        userId: session.user.id,
        p256dh,
        auth
      },
      create: {
        userId: session.user.id,
        endpoint,
        p256dh,
        auth
      }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Failed to subscribe:", err);
    return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawBody = await req.json();
    const parsed = pushUnsubscribeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Endpoint is required" }, { status: 400 });
    }

    const endpoint = sanitizeInput(parsed.data.endpoint);

    await db.pushsubscription.deleteMany({
      where: {
        userId: session.user.id,
        endpoint
      }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Failed to unsubscribe:", err);
    return NextResponse.json({ error: "Failed to unsubscribe" }, { status: 500 });
  }
}
