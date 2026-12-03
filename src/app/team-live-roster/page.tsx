import React from "react";
import { enforceAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import DashboardLayout from "@/components/DashboardLayout";
import TeamLiveRosterList from "@/components/TeamLiveRosterList";

export const dynamic = "force-dynamic";

export default async function TeamLiveRosterPage() {
  const user = await enforceAuth(["SUPER_ADMIN", "COMPANY_OWNER", "TEAM_LEAD"]);

  const accountsQueryPromise = (async () => {
    if (user.role === "SUPER_ADMIN") {
      return db.account.findMany({
        where: { isArchived: false },
        include: {
          platform: true,
          user_account_createdByIdTouser: {
            select: { name: true, email: true }
          }
        },
        orderBy: { createdAt: "desc" }
      });
    }
    if (user.role === "COMPANY_OWNER") {
      return db.account.findMany({
        where: { companyId: user.companyId, isArchived: false },
        include: {
          platform: true,
          user_account_createdByIdTouser: {
            select: { name: true, email: true }
          }
        },
        orderBy: { createdAt: "desc" }
      });
    }
    if (user.role === "TEAM_LEAD") {
      const associates = await db.user.findMany({
        where: { teamLeadId: user.id, isArchived: false },
        select: { id: true }
      });
      const associateIds = associates.map(a => a.id);
      if (associateIds.length === 0) return [];
      return db.account.findMany({
        where: {
          createdById: { in: associateIds },
          isArchived: false
        },
        include: {
          platform: true,
          user_account_createdByIdTouser: {
            select: { name: true, email: true }
          }
        },
        orderBy: { createdAt: "desc" }
      });
    }
    return [];
  })();

  const [company, accounts, activeAssociates] = await Promise.all([
    user.companyId
      ? db.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      : Promise.resolve(null),
    accountsQueryPromise,
    db.user.findMany({
      where: {
        role: "SALES_ASSOCIATE",
        status: "APPROVED",
        isArchived: false,
        ...(user.role === "SUPER_ADMIN" ? {} : { companyId: user.companyId || "" }),
        ...(user.role === "TEAM_LEAD" ? { teamLeadId: user.id } : {})
      },
      select: {
        id: true,
        name: true,
        email: true
      },
      orderBy: {
        name: "asc"
      }
    })
  ]);

  const companyName = company?.name ?? null;

  return (
    <DashboardLayout user={{ ...user, companyName }}>
      <TeamLiveRosterList 
        initialAccounts={accounts} 
        user={user} 
        activeAssociates={activeAssociates}
      />
    </DashboardLayout>
  );
}
