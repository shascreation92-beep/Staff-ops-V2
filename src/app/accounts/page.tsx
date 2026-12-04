import React from "react";
import { enforceAuth, getCompanyFilter } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import DashboardLayout from "@/components/DashboardLayout";
import AccountsList from "@/components/AccountsList";

export const dynamic = "force-dynamic";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams?: Promise<{ platform?: string; status?: string }>;
}) {
  const user = await enforceAuth();
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const companyFilter = getCompanyFilter(user);

  // Fetch accounts scoped to company (or personal if Team Lead / Sales Associate)
  const accountsFilter = (user.role === "TEAM_LEAD" || user.role === "SALES_ASSOCIATE")
    ? { createdById: user.id, isArchived: false }
    : { ...companyFilter, isArchived: false };

  const [company, accounts, initialPlatforms] = await Promise.all([
    user.companyId
      ? db.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      : Promise.resolve(null),
    db.account.findMany({
      where: accountsFilter,
      include: {
        platform: true,
        company: {
          select: { name: true }
        },
        user_account_createdByIdTouser: {
          select: { name: true, email: true, role: true }
        },
        user_account_updatedByIdTouser: {
          select: { name: true, email: true }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    db.platform.findMany({
      where: {
        isArchived: false
      }
    })
  ]);

  const companyName = company?.name ?? null;
  let platforms = initialPlatforms;

  if (platforms.length === 0) {
    const defaultPlatformNames = [
      "Facebook",
      "eBay",
      "Gumtree",
      "Vinted",
      "AutoTrader",
      "Shopify",
      "Amazon",
      "Google Ads",
      "Website / Direct",
      "Other"
    ];

    for (const name of defaultPlatformNames) {
      await db.platform.create({
        data: {
          id: `plat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name,
          updatedAt: new Date()
        }
      }).catch(() => null);
    }

    platforms = await db.platform.findMany({
      where: {
        isArchived: false
      }
    });
  }

  // Fetch companies (for Super Admin provisioning selection)
  let companies: any[] = [];
  if (user.role === "SUPER_ADMIN") {
    companies = await db.company.findMany({
      where: {
        isArchived: false,
        status: "APPROVED"
      },
      select: {
        id: true,
        name: true
      }
    });
  }

  // Fetch rules for threshold check
  const rulesList = await db.rule.findMany({
    where: user.role === "SUPER_ADMIN" ? {} : {
      companyId: user.companyId || ""
    }
  });
  
  const rulesMap: Record<string, string> = {};
  rulesList.forEach(r => {
    rulesMap[r.key] = r.value;
  });

  // Calculate duplicate ID Name counts across current records
  const idNameCounts = await db.account.groupBy({
    by: ['idName'],
    where: accountsFilter,
    _count: {
      idName: true
    }
  });

  const duplicateMap: Record<string, number> = {};
  idNameCounts.forEach(item => {
    duplicateMap[item.idName] = item._count.idName;
  });

  // Fetch active team leads in the company (or globally if super admin)
  const teamLeads = await db.user.findMany({
    where: {
      role: "TEAM_LEAD",
      isArchived: false,
      status: "APPROVED",
      ...(user.role === "SUPER_ADMIN" ? {} : { companyId: user.companyId || "" })
    },
    select: {
      id: true,
      name: true,
      email: true
    },
    orderBy: {
      name: "asc"
    }
  });

  const platformParam =
    typeof resolvedSearchParams.platform === "string"
      ? resolvedSearchParams.platform.trim().toLowerCase()
      : "";
  const matchedPlatform = platformParam
    ? platforms.find((p) => p.name.toLowerCase().includes(platformParam))
    : null;
  const initialPlatformId = matchedPlatform ? matchedPlatform.id : "ALL";
  const initialStatus =
    typeof resolvedSearchParams.status === "string" && resolvedSearchParams.status.trim()
      ? resolvedSearchParams.status.trim()
      : "ALL";

  return (
    <DashboardLayout user={{ ...user, companyName }}>
      <AccountsList
        currentUser={user}
        accounts={accounts}
        platforms={platforms}
        companies={companies}
        rules={rulesMap}
        duplicateMap={duplicateMap}
        teamLeads={teamLeads}
        initialPlatformId={initialPlatformId}
        initialStatus={initialStatus}
      />
    </DashboardLayout>
  );
}
