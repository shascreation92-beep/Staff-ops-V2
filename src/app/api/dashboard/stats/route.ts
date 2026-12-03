import { NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

export async function GET() {
  const session = await getServerAuthSession();
  
  if (!session?.user?.id || session.user.role !== "SALES_ASSOCIATE") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userId = session.user.id;
    const companyId = session.user.companyId || "";

    const [rulesList, dbPlatforms] = await Promise.all([
      db.rule.findMany({ where: { companyId } }),
      db.platform.findMany({ where: { isArchived: false } })
    ]);

    const targetRuleFB = rulesList.find(r => r.key === "targetToMaintainFB");
    const targetRuleGlobal = rulesList.find(r => r.key === "targetToMaintain");
    const fbTarget = targetRuleFB ? (parseInt(targetRuleFB.value, 10) || 40) : (targetRuleGlobal ? (parseInt(targetRuleGlobal.value, 10) || 40) : 40);

    const fbPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("facebook"));
    const vintedPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("vinted"));
    const gumtreePlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("gumtree"));

    const grouped = await db.account.groupBy({
      by: ["platformId", "status", "issueType", "verificationStatus"],
      where: { createdById: userId, isArchived: false },
      _count: { _all: true },
    });

    const issueTypesSet = new Set(["Marketplace Issue", "Identity Issue", "Suspended", "Code Issue"]);
    let saTotalAccounts = 0;
    let fbTotal = 0, fbActive = 0, fbVerified = 0, fbUnverified = 0, fbMarketplace = 0, fbIdentity = 0, fbCode = 0, fbSuspended = 0;
    let vintedTotal = 0, vintedVerified = 0, vintedUnverified = 0, vintedSuspended = 0;
    let gumtreeTotal = 0, gumtreeVerified = 0, gumtreeUnverified = 0, gumtreeSuspended = 0;

    for (const row of grouped) {
      const count = row._count._all;
      saTotalAccounts += count;

      if (fbPlatform && row.platformId === fbPlatform.id) {
        fbTotal += count;
        if (row.verificationStatus === "Yes") fbVerified += count;
        else if (row.verificationStatus === "No") fbUnverified += count;
        if (row.status === "SORTED") {
          if (!row.issueType || !issueTypesSet.has(row.issueType)) fbActive += count;
          else if (row.issueType === "Marketplace Issue") fbMarketplace += count;
          else if (row.issueType === "Identity Issue") fbIdentity += count;
          else if (row.issueType === "Code Issue") fbCode += count;
          else if (row.issueType === "Suspended") fbSuspended += count;
        }
      } else if (vintedPlatform && row.platformId === vintedPlatform.id) {
        vintedTotal += count;
        if (row.verificationStatus === "Yes") vintedVerified += count;
        else if (row.verificationStatus === "No") vintedUnverified += count;
        if (row.status === "SORTED" && row.issueType === "Suspended") vintedSuspended += count;
      } else if (gumtreePlatform && row.platformId === gumtreePlatform.id) {
        gumtreeTotal += count;
        if (row.verificationStatus === "Yes") gumtreeVerified += count;
        else if (row.verificationStatus === "No") gumtreeUnverified += count;
        if (row.status === "SORTED" && row.issueType === "Suspended") gumtreeSuspended += count;
      }
    }

    return NextResponse.json({
      saTotalAccounts,
      fbTotal,
      fbActive,
      fbVerified,
      fbUnverified,
      fbMarketplace,
      fbIdentity,
      fbCode,
      fbSuspended,
      fbTarget,
      vintedTotal,
      vintedVerified,
      vintedUnverified,
      vintedSuspended,
      gumtreeTotal,
      gumtreeVerified,
      gumtreeUnverified,
      gumtreeSuspended
    });
  } catch (error: any) {
    console.error("Dashboard stats API error:", error);
    return NextResponse.json({ error: "Failed to load dashboard metrics" }, { status: 500 });
  }
}
