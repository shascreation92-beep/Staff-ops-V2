import { NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { z } from "zod";

const itConfigPostSchema = z.object({
  facebookCost: z.coerce.number().min(0).max(100000).optional(),
  vintedCost: z.coerce.number().min(0).max(100000).optional(),
});

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const companyId = session.user.companyId || "";
  if (!companyId) {
    return NextResponse.json({ facebookCost: 300, vintedCost: 300 });
  }

  try {
    const rules = await db.rule.findMany({
      where: {
        companyId,
        key: { in: ["facebook_verification_cost", "vinted_verification_cost", "verification_cost"] }
      }
    });

    const facebookCostRule = rules.find(r => r.key === "facebook_verification_cost");
    const vintedCostRule = rules.find(r => r.key === "vinted_verification_cost");
    const fallbackCostRule = rules.find(r => r.key === "verification_cost");

    const parseCost = (val: string | undefined) => {
      if (val === undefined) return 300;
      const num = parseFloat(val);
      return Number.isNaN(num) ? 300 : num;
    };

    const facebookCost = facebookCostRule
      ? parseCost(facebookCostRule.value)
      : fallbackCostRule
        ? parseCost(fallbackCostRule.value)
        : 300;

    const vintedCost = vintedCostRule
      ? parseCost(vintedCostRule.value)
      : 300;

    return NextResponse.json({ facebookCost, vintedCost });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch cost" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden: Access restricted to Owners, IT Department, and Super Admins" }, { status: 403 });
  }

  const companyId = session.user.companyId || "";
  if (!companyId) {
    return NextResponse.json({ error: "No company context found" }, { status: 400 });
  }

  try {
    const rawBody = await req.json();
    const parsed = itConfigPostSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cost configuration values" }, { status: 400 });
    }
    const body = parsed.data;
    
    if (body.facebookCost !== undefined) {
      const fbStr = String(body.facebookCost);
      const existingFbRule = await db.rule.findUnique({
        where: { key_companyId: { key: "facebook_verification_cost", companyId } }
      });
      if (existingFbRule) {
        await db.rule.update({
          where: { id: existingFbRule.id },
          data: { value: fbStr, updatedAt: new Date() }
        });
      } else {
        await db.rule.create({
          data: {
            id: crypto.randomUUID(),
            name: "Facebook Verification Cost",
            key: "facebook_verification_cost",
            value: fbStr,
            companyId,
            updatedAt: new Date()
          }
        });
      }
    }

    if (body.vintedCost !== undefined) {
      const vintedStr = String(body.vintedCost);
      const existingVintedRule = await db.rule.findUnique({
        where: { key_companyId: { key: "vinted_verification_cost", companyId } }
      });
      if (existingVintedRule) {
        await db.rule.update({
          where: { id: existingVintedRule.id },
          data: { value: vintedStr, updatedAt: new Date() }
        });
      } else {
        await db.rule.create({
          data: {
            id: crypto.randomUUID(),
            name: "Vinted Verification Cost",
            key: "vinted_verification_cost",
            value: vintedStr,
            companyId,
            updatedAt: new Date()
          }
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("API /api/it-config POST error:", error);
    return NextResponse.json({ error: "Failed to update cost" }, { status: 500 });
  }
}
