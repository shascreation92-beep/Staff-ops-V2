import React from "react";
import type { Metadata } from "next";
import { enforceAuth, getCompanyFilter, getServerAuthSession } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Worknode | Smarter Teams. Better Business.",
  description: "Manage your team operations, live rosters, chats, and dual-lock audit trails efficiently with Worknode.",
  keywords: ["Worknode", "Team Management", "Roster scheduling", "SaaS Dashboard", "Multi-tenant", "SOC2"],
  openGraph: {
    title: "Worknode | Smarter Teams. Better Business.",
    description: "Manage your team operations, live rosters, chats, and dual-lock audit trails efficiently with Worknode.",
    type: "website",
  }
};

export const dynamic = "force-dynamic";
import nextDynamic from "next/dynamic";
import DashboardLayout from "@/components/DashboardLayout";
import WelcomeLandingPage from "@/components/WelcomeLandingPage";
import { TelemetryData } from "@/components/ITTelemetryWidget";

// Code-split role-specific dashboard views to shrink bundle size
const SalesAssociateDashboard = nextDynamic(() => import("@/components/SalesAssociateDashboard"));
const TeamLeadDashboard = nextDynamic(() => import("@/components/TeamLeadDashboard"));
const ITTelemetryWidget = nextDynamic(() => import("@/components/ITTelemetryWidget"));
const PendingOnboardingList = nextDynamic(() => import("@/components/PendingOnboardingList"));
const TeamWiseBreakdown = nextDynamic(() => import("@/components/TeamWiseBreakdown"));

import { 
  Database, 
  ShieldCheck, 
  Clock, 
  Users, 
  Building,
  UserCheck,
  CheckCircle,
  ShieldAlert,
  AlertCircle,
  HelpCircle,
  Target,
  AlertTriangle,
  MinusCircle,
  Store,
  Coins,
  KeyRound
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";


export default async function DashboardPage() {
  const session = await getServerAuthSession();

  if (!session?.user) {
    return <WelcomeLandingPage />;
  }

  let content: React.ReactNode = null;
  let loadError: any = null;

  try {
    content = await renderAuthenticatedDashboard();
  } catch (error: any) {
    if (error?.message === "NEXT_REDIRECT" || error?.digest?.includes("NEXT_REDIRECT")) {
      throw error;
    }
    loadError = error;
  }

  if (loadError) {
    console.error("Dashboard Page Render Error:", loadError);
    return (
      <div style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        padding: "2rem",
        background: "linear-gradient(135deg, #03045E 0%, #000814 100%)",
        color: "#FFFFFF",
        textAlign: "center"
      }}>
        <div style={{
          maxWidth: "600px",
          width: "100%",
          background: "rgba(255, 255, 255, 0.04)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: "16px",
          padding: "2rem",
          backdropFilter: "blur(12px)"
        }}>
          <h2 style={{ color: "#EF4444", marginBottom: "1rem" }}>Dashboard Diagnostic Report</h2>
          <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.7)" }}>An error occurred while loading dashboard metrics:</p>
          <pre style={{
            background: "rgba(0,0,0,0.5)",
            padding: "1rem",
            borderRadius: "8px",
            color: "#FCA5A5",
            textAlign: "left",
            fontSize: "0.8rem",
            overflowX: "auto",
            whiteSpace: "pre-wrap"
          }}>
            {process.env.NODE_ENV === "development"
              ? (loadError?.stack || loadError?.message || String(loadError))
              : "Unable to load dashboard metrics. Please try signing in again."}
          </pre>
          <a href="/auth/signin" style={{
            display: "inline-block",
            marginTop: "1.5rem",
            padding: "0.6rem 1.25rem",
            background: "#0077B6",
            color: "white",
            borderRadius: "8px",
            textDecoration: "none",
            fontWeight: 700
          }}>Re-authenticate</a>
        </div>
      </div>
    );
  }

  return content;
}

async function renderAuthenticatedDashboard() {
    // Enforce server-side authentication and status checks
    const user = await enforceAuth();
    
    // Get scoped company filter
    const companyFilter = getCompanyFilter(user);

    // Parallelize all root stats, rules, and platform queries
    const [
      companyObj,
      dashboardPinnedNotes,
      totalAccounts,
      verifiedAccounts,
      pendingReviews,
      activeEmployees,
      companyCount,
      totalSystemUsers,
      pendingUsers,
      companyTeamLeadsList,
      targetRule,
      costRules,
      dbPlatforms
    ] = await Promise.all([
      user.companyId ? db.company.findUnique({ where: { id: user.companyId }, select: { name: true } }) : null,
      db.personalnote.findMany({ where: { userId: user.id, isPinned: true }, orderBy: { updatedAt: "desc" } }),
      db.account.count({ where: { ...companyFilter, isArchived: false } }),
      db.account.count({ where: { ...companyFilter, isArchived: false, verificationStatus: "Yes" } }),
      db.account.count({ where: { ...companyFilter, isArchived: false, status: "UNDER_REVIEW" } }),
      db.employee.count({ where: { ...companyFilter, isArchived: false, status: "ACTIVE" } }),
      user.role === "SUPER_ADMIN" ? db.company.count({ where: { isArchived: false } }) : 0,
      user.role === "SUPER_ADMIN" 
        ? db.user.count({ where: { isArchived: false } })
        : db.user.count({ where: { isArchived: false, companyId: user.companyId } }),
      ["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(user.role)
        ? db.user.findMany({
            where: {
              status: "PENDING",
              role: "SALES_ASSOCIATE",
              companyId: user.role === "SUPER_ADMIN" ? undefined : (user.companyId || "")
            },
            include: {
              company: { select: { name: true } },
              user: { select: { name: true } }
            },
            orderBy: { createdAt: "desc" }
          })
        : [],
      db.user.findMany({
        where: { ...companyFilter, role: "TEAM_LEAD", isArchived: false },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" }
      }),
      db.rule.findFirst({
        where: { companyId: user.companyId || undefined, key: { in: ["targetToMaintainFB", "targetToMaintain"] } }
      }),
      db.rule.findMany({
        where: { companyId: user.companyId || undefined, key: { in: ["facebook_verification_cost", "vinted_verification_cost", "verification_cost"] } }
      }),
      db.platform.findMany({ where: { isArchived: false } })
    ]);

    const companyName = companyObj?.name || null;
    const companyTeamLeadsCount = companyTeamLeadsList.length;
    const targetValuePerTL = targetRule ? (parseInt(targetRule.value, 10) || 40) : 40;
    const totalOfficeTarget = targetValuePerTL * companyTeamLeadsCount;

    const fbCostRule = costRules.find(r => r.key === "facebook_verification_cost");
    const vintedCostRule = costRules.find(r => r.key === "vinted_verification_cost");
    const fallbackCostRule = costRules.find(r => r.key === "verification_cost");

    const parseCost = (val: string | undefined) => {
      if (val === undefined) return 300;
      const num = parseFloat(val);
      return Number.isNaN(num) ? 300 : num;
    };

    const facebookCost = fbCostRule
      ? parseCost(fbCostRule.value)
      : fallbackCostRule
        ? parseCost(fallbackCostRule.value)
        : 300;

    const vintedCost = vintedCostRule
      ? parseCost(vintedCostRule.value)
      : 300;

    // Find FB and Vinted platforms
    const fbPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("facebook"));
    const vintedPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("vinted"));

    const fbWhere = fbPlatform ? { platformId: fbPlatform.id } : { platform: { name: { contains: "facebook" } } };
    const vintedWhere = vintedPlatform ? { platformId: vintedPlatform.id } : { platform: { name: { contains: "vinted" } } };

  const isAdminOrIT = !["SALES_ASSOCIATE", "TEAM_LEAD"].includes(user.role);

  // Fetch team-wise metrics (only needed for Admin / Owner / IT views)
  const teamLeadsStats = isAdminOrIT
    ? await Promise.all(
        companyTeamLeadsList.map(async (tl) => {
      // Find team members
      const teamMembers = await db.user.findMany({
        where: { teamLeadId: tl.id, isArchived: false },
        select: { id: true }
      });
      const teamUserIds = [tl.id, ...teamMembers.map(m => m.id)];

      const [
        totalAccounts,
        verifiedAccounts,
        unverifiedAccounts,
        fbAccounts,
        fbUnverifiedAccounts,
        vintedAccounts,
        fbMarketplaceIssues,
        fbIdentityAccounts,
        fbCodeIssues,
        fbSuspendedMarketplaces,
        vintedVerified,
        vintedUnverified,
        vintedSuspended
      ] = await Promise.all([
        db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "Yes", isArchived: false } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "No", isArchived: false } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "No", isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false, ...vintedWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Marketplace Issue", isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Identity Issue", isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Code Issue", isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Suspended", isArchived: false, ...fbWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "Yes", isArchived: false, ...vintedWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "No", isArchived: false, ...vintedWhere } }),
        db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Suspended", isArchived: false, ...vintedWhere } })
      ]);

      const fbActiveAccounts = Math.max(
        0,
        fbAccounts - (
          fbIdentityAccounts +
          fbMarketplaceIssues +
          fbCodeIssues +
          fbSuspendedMarketplaces +
          fbUnverifiedAccounts
        )
      );

      return {
        id: tl.id,
        name: tl.name || "Unnamed Team Lead",
        email: tl.email,
        teamMembersCount: teamMembers.length,
        stats: {
          totalAccounts,
          verifiedAccounts,
          unverifiedAccounts,
          fbAccounts,
          fbActiveAccounts,
          fbUnverifiedAccounts,
          vintedAccounts,
          fbMarketplaceIssues,
          fbIdentityAccounts,
          fbCodeIssues,
          fbSuspendedMarketplaces,
          vintedVerified,
          vintedUnverified,
          vintedSuspended
        }
      };
    })
  )
    : [];

  const allSalesAssociates = await db.user.findMany({
    where: {
      ...companyFilter,
      role: "SALES_ASSOCIATE",
      isArchived: false
    },
    select: {
      id: true,
      name: true,
      teamLeadId: true
    },
    orderBy: {
      name: "asc"
    }
  });

  // Row 2 Queries: Facebook Dedicated Operations
  const [
    itTotalFbAccounts,
    itFbUnverifiedAccounts,
    itFbMarketplaceIssues,
    itFbIdentityAccounts,
    itFbCodeIssues,
    itFbSuspendedMarketplaces
  ] = await Promise.all([
    db.account.count({ where: { ...companyFilter, isArchived: false, ...fbWhere } }),
    db.account.count({ where: { ...companyFilter, isArchived: false, verificationStatus: "No", ...fbWhere } }),
    db.account.count({ where: { ...companyFilter, status: "SORTED", issueType: "Marketplace Issue", isArchived: false, ...fbWhere } }),
    db.account.count({ where: { ...companyFilter, status: "SORTED", issueType: "Identity Issue", isArchived: false, ...fbWhere } }),
    db.account.count({ where: { ...companyFilter, status: "SORTED", issueType: "Code Issue", isArchived: false, ...fbWhere } }),
    db.account.count({ where: { ...companyFilter, status: "SORTED", issueType: "Suspended", isArchived: false, ...fbWhere } })
  ]);

  // Second KPI Card: Only fully active accounts (Total minus FB Identity, Marketplace Issue, Code Issue, Suspended, and Unverified)
  const itFbActiveAccounts = Math.max(
    0,
    itTotalFbAccounts - (
      itFbIdentityAccounts +
      itFbMarketplaceIssues +
      itFbCodeIssues +
      itFbSuspendedMarketplaces +
      itFbUnverifiedAccounts
    )
  );

  // Row 3 Queries: Vinted Dedicated Operations
  const [
    itTotalVintedAccounts,
    itVintedVerified,
    itVintedUnverified,
    itVintedSuspended
  ] = await Promise.all([
    db.account.count({ where: { ...companyFilter, isArchived: false, ...vintedWhere } }),
    db.account.count({ where: { ...companyFilter, isArchived: false, verificationStatus: "Yes", ...vintedWhere } }),
    db.account.count({ where: { ...companyFilter, isArchived: false, verificationStatus: "No", ...vintedWhere } }),
    db.account.count({ where: { ...companyFilter, status: "SORTED", issueType: "Suspended", isArchived: false, ...vintedWhere } })
  ]);

  // Team Lead specific metrics
  let combinedStats = {
    totalCombinedAccounts: 0,
    combinedFbTarget: 0,

    fbTotalCombined: 0,
    fbActiveCombined: 0,
    fbVerifiedCombined: 0,
    fbUnverifiedCombined: 0,
    fbMarketplaceCombined: 0,
    fbIdentityCombined: 0,
    fbCodeCombined: 0,

    vintedTotalCombined: 0,
    vintedVerifiedCombined: 0,
    vintedUnverifiedCombined: 0,
    vintedSuspendedCombined: 0
  };

  let tlPersonalStats = {
    saTotalAccounts: 0,
    fbTotal: 0,
    fbActive: 0,
    fbVerified: 0,
    fbUnverified: 0,
    fbMarketplace: 0,
    fbIdentity: 0,
    fbCode: 0,
    fbSuspended: 0,
    fbTarget: 15,
    vintedTotal: 0,
    vintedVerified: 0,
    vintedUnverified: 0,
    vintedSuspended: 0,
    gumtreeTotal: 0,
    gumtreeVerified: 0,
    gumtreeUnverified: 0,
    gumtreeSuspended: 0
  };

  let tlGlobalFeed: any[] = [];

  // Sales Associate specific metrics
  // Load platform-specific counts for Sales Associate
  let saTotalAccounts = 0;
  
  // Facebook metrics
  let fbTotal = 0, fbActive = 0, fbVerified = 0, fbUnverified = 0;
  let fbMarketplace = 0, fbIdentity = 0, fbCode = 0, fbTarget = 15, fbSuspended = 0;
  
  // Vinted metrics
  let vintedTotal = 0, vintedVerified = 0, vintedUnverified = 0, vintedSuspended = 0;
  
  // Gumtree metrics
  let gumtreeTotal = 0, gumtreeVerified = 0, gumtreeUnverified = 0, gumtreeSuspended = 0;

  if (user.role === "TEAM_LEAD") {
    const [rulesList, dbPlatforms, teamMembers] = await Promise.all([
      db.rule.findMany({ where: { companyId: user.companyId || "" } }),
      db.platform.findMany({ where: { isArchived: false } }),
      db.user.findMany({ where: { teamLeadId: user.id, isArchived: false }, select: { id: true } })
    ]);

    const teamUserIds = [user.id, ...teamMembers.map(m => m.id)];

    const targetRuleFB = rulesList.find(r => r.key === "targetToMaintainFB");
    const targetRuleGlobal = rulesList.find(r => r.key === "targetToMaintain");
    const fbTarget = targetRuleFB ? (parseInt(targetRuleFB.value, 10) || 15) : (targetRuleGlobal ? (parseInt(targetRuleGlobal.value, 10) || 15) : 15);
    const combinedFbTarget = fbTarget * teamUserIds.length;

    const fbPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("facebook"));
    const vintedPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("vinted"));
    const gumtreePlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("gumtree"));

    const fbWhere = fbPlatform ? { platformId: fbPlatform.id } : { platform: { name: { contains: "facebook" } } };
    const vintedWhere = vintedPlatform ? { platformId: vintedPlatform.id } : { platform: { name: { contains: "vinted" } } };
    const gumtreeWhere = gumtreePlatform ? { platformId: gumtreePlatform.id } : { platform: { name: { contains: "gumtree" } } };

    const [
      _totalCombinedAccounts,
      _fbTotalCombined,
      _fbActiveCombined,
      _fbVerifiedCombined,
      _fbUnverifiedCombined,
      _fbMarketplaceCombined,
      _fbIdentityCombined,
      _fbCodeCombined,
      _vintedTotalCombined,
      _vintedVerifiedCombined,
      _vintedUnverifiedCombined,
      _vintedSuspendedCombined,

      _saTotalAccounts,
      _fbTotal, _fbActive, _fbVerified, _fbUnverified, _fbMarketplace, _fbIdentity, _fbCode, _fbSuspended,
      _vintedTotal, _vintedVerified, _vintedUnverified, _vintedSuspended,
      _gumtreeTotal, _gumtreeVerified, _gumtreeUnverified, _gumtreeSuspended,

      feed
    ] = await Promise.all([
      db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: { notIn: ["Marketplace Issue", "Identity Issue", "Suspended", "Code Issue"] }, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "Yes", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "No", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Marketplace Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Identity Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Code Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "Yes", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, verificationStatus: "No", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: { in: teamUserIds }, status: "SORTED", issueType: "Suspended", isArchived: false, ...vintedWhere } }),

      db.account.count({ where: { createdById: user.id, isArchived: false } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: { notIn: ["Marketplace Issue", "Identity Issue", "Suspended", "Code Issue"] }, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Marketplace Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Identity Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Code Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...gumtreeWhere } }),

      db.account.findMany({
        where: { createdById: { in: teamUserIds }, isArchived: false },
        include: {
          platform: { select: { name: true } },
          user_account_createdByIdTouser: { select: { name: true, role: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 5
      })
    ]);

    combinedStats = {
      totalCombinedAccounts: _totalCombinedAccounts,
      combinedFbTarget,
      fbTotalCombined: _fbTotalCombined,
      fbActiveCombined: _fbActiveCombined,
      fbVerifiedCombined: _fbVerifiedCombined,
      fbUnverifiedCombined: _fbUnverifiedCombined,
      fbMarketplaceCombined: _fbMarketplaceCombined,
      fbIdentityCombined: _fbIdentityCombined,
      fbCodeCombined: _fbCodeCombined,
      vintedTotalCombined: _vintedTotalCombined,
      vintedVerifiedCombined: _vintedVerifiedCombined,
      vintedUnverifiedCombined: _vintedUnverifiedCombined,
      vintedSuspendedCombined: _vintedSuspendedCombined
    };

    tlPersonalStats = {
      saTotalAccounts: _saTotalAccounts,
      fbTotal: _fbTotal,
      fbActive: _fbActive,
      fbVerified: _fbVerified,
      fbUnverified: _fbUnverified,
      fbMarketplace: _fbMarketplace,
      fbIdentity: _fbIdentity,
      fbCode: _fbCode,
      fbSuspended: _fbSuspended,
      fbTarget,
      vintedTotal: _vintedTotal,
      vintedVerified: _vintedVerified,
      vintedUnverified: _vintedUnverified,
      vintedSuspended: _vintedSuspended,
      gumtreeTotal: _gumtreeTotal,
      gumtreeVerified: _gumtreeVerified,
      gumtreeUnverified: _gumtreeUnverified,
      gumtreeSuspended: _gumtreeSuspended
    };

    tlGlobalFeed = feed;
  }

  if (user.role === "SALES_ASSOCIATE") {
    const [rulesList, dbPlatforms] = await Promise.all([
      db.rule.findMany({ where: { companyId: user.companyId || "" } }),
      db.platform.findMany({ where: { isArchived: false } })
    ]);

    const targetRuleFB = rulesList.find(r => r.key === "targetToMaintainFB");
    const targetRuleGlobal = rulesList.find(r => r.key === "targetToMaintain");
    fbTarget = targetRuleFB ? (parseInt(targetRuleFB.value, 10) || 15) : (targetRuleGlobal ? (parseInt(targetRuleGlobal.value, 10) || 15) : 15);

    const fbPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("facebook"));
    const vintedPlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("vinted"));
    const gumtreePlatform = dbPlatforms.find(p => p.name.toLowerCase().includes("gumtree"));

    const fbWhere = fbPlatform ? { platformId: fbPlatform.id } : { platform: { name: { contains: "facebook" } } };
    const vintedWhere = vintedPlatform ? { platformId: vintedPlatform.id } : { platform: { name: { contains: "vinted" } } };
    const gumtreeWhere = gumtreePlatform ? { platformId: gumtreePlatform.id } : { platform: { name: { contains: "gumtree" } } };

    const [
      _saTotalAccounts,
      _fbTotal, _fbActive, _fbVerified, _fbUnverified, _fbMarketplace, _fbIdentity, _fbCode, _fbSuspended,
      _vintedTotal, _vintedVerified, _vintedUnverified, _vintedSuspended,
      _gumtreeTotal, _gumtreeVerified, _gumtreeUnverified, _gumtreeSuspended
    ] = await Promise.all([
      db.account.count({ where: { createdById: user.id, isArchived: false } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: { notIn: ["Marketplace Issue", "Identity Issue", "Suspended", "Code Issue"] }, isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Marketplace Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Identity Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Code Issue", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...fbWhere } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...vintedWhere } }),
      db.account.count({ where: { createdById: user.id, isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "Yes", isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, verificationStatus: "No", isArchived: false, ...gumtreeWhere } }),
      db.account.count({ where: { createdById: user.id, status: "SORTED", issueType: "Suspended", isArchived: false, ...gumtreeWhere } }),
    ]);

    saTotalAccounts = _saTotalAccounts;
    fbTotal = _fbTotal; fbActive = _fbActive; fbVerified = _fbVerified; fbUnverified = _fbUnverified;
    fbMarketplace = _fbMarketplace; fbIdentity = _fbIdentity; fbCode = _fbCode; fbSuspended = _fbSuspended;
    vintedTotal = _vintedTotal; vintedVerified = _vintedVerified; vintedUnverified = _vintedUnverified; vintedSuspended = _vintedSuspended;
    gumtreeTotal = _gumtreeTotal; gumtreeVerified = _gumtreeVerified; gumtreeUnverified = _gumtreeUnverified; gumtreeSuspended = _gumtreeSuspended;
  }

  // Fetch Operations & IT Telemetry Data (only needed for Admin / Owner / IT views)
  const companyEmployees = isAdminOrIT
    ? await db.employee.findMany({
        where: {
          ...companyFilter,
          isArchived: false
        },
        select: {
          id: true,
          laptopBrand: true,
          windowsVersion: true,
          vpnProvider: true,
          laptopPassword: true,
          vpnCredentials: true,
          user: {
            select: {
              id: true,
              status: true,
              lastActiveAt: true
            }
          }
        }
      })
    : [];

  const totalEmployeesCount = companyEmployees.length;
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

  let onlineCount = 0;
  let offlineCount = 0;

  const brandCounts = { HP: 0, Dell: 0, ThinkPad: 0, Other: 0 };
  const osCounts = { Windows_11: 0, Windows_10: 0, Other: 0 };
  const vpnCounts = {
    Surfshark: 0,
    ExpressVPN: 0,
    NordVPN: 0,
    ProtonVPN: 0,
    PureVPN: 0,
    HideMe: 0,
    Unassigned: 0
  };

  let hasLaptopPasswordCount = 0;
  let hasVpnCredentialsCount = 0;

  for (const emp of companyEmployees) {
    if (emp.user?.lastActiveAt && new Date(emp.user.lastActiveAt) > fiveMinAgo) {
      onlineCount++;
    } else {
      offlineCount++;
    }

    if (emp.laptopBrand && emp.laptopBrand in brandCounts) {
      brandCounts[emp.laptopBrand]++;
    } else {
      brandCounts.Other++;
    }

    if (emp.windowsVersion && emp.windowsVersion in osCounts) {
      osCounts[emp.windowsVersion]++;
    } else {
      osCounts.Other++;
    }

    if (emp.vpnProvider && emp.vpnProvider in vpnCounts) {
      vpnCounts[emp.vpnProvider as keyof typeof vpnCounts]++;
    } else {
      vpnCounts.Unassigned++;
    }

    if (emp.laptopPassword) hasLaptopPasswordCount++;
    if (emp.vpnCredentials) hasVpnCredentialsCount++;
  }

  const telemetryData: TelemetryData = {
    totalEmployeesCount,
    onlineCount,
    offlineCount,
    brandCounts,
    osCounts,
    vpnCounts,
    hasLaptopPasswordCount,
    hasVpnCredentialsCount
  };

  return (
    <DashboardLayout user={{ ...user, companyName }}>
      {/* Welcome Area */}
      {user.role !== "SALES_ASSOCIATE" && user.role !== "TEAM_LEAD" && (
        <div className="glass-panel" style={{
          padding: "1.75rem 2rem",
          marginBottom: "2rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          position: "relative",
          zIndex: 50
        }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }} className="text-gold-gradient">
              WELCOME BACK, {user.name?.toUpperCase() || "OPERATOR"}
            </h1>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              Current node operations running at normal threshold parameters.
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <NotificationBell />
          </div>
        </div>
      )}

      {/* Pinned IT Notes / Alerts for Dashboard Headers */}
      {dashboardPinnedNotes.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "1.5rem" }}>
          {dashboardPinnedNotes.map((note) => (
            <div key={note.id} className="glass-panel" style={{
              padding: "1rem 1.5rem",
              background: note.color === "red" ? "rgba(239, 68, 68, 0.05)" : (note.color === "blue" ? "rgba(59, 130, 246, 0.05)" : (note.color === "green" ? "rgba(16, 185, 129, 0.05)" : "rgba(245, 158, 11, 0.05)")),
              borderLeft: `5px solid ${note.color === "red" ? "#EF4444" : (note.color === "blue" ? "#3B82F6" : (note.color === "green" ? "#10B981" : "#F59E0B"))}`,
              borderRadius: "12px",
              boxShadow: "var(--shadow-sm)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem"
            }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {note.category && (
                    <span style={{
                      fontSize: "0.62rem",
                      fontWeight: 850,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      background: note.category.toLowerCase().includes("server") ? "rgba(239, 68, 68, 0.15)" : 
                                 (note.category.toLowerCase().includes("fb") ? "rgba(59, 130, 246, 0.15)" : "rgba(107, 114, 128, 0.15)"),
                      color: note.category.toLowerCase().includes("server") ? "#EF4444" : 
                             (note.category.toLowerCase().includes("fb") ? "#3B82F6" : "#6B7280"),
                      padding: "0.15rem 0.4rem",
                      borderRadius: "4px"
                    }}>
                      {note.category}
                    </span>
                  )}
                  <span style={{ fontSize: "0.85rem", fontWeight: 800, color: "var(--text-primary)" }}>
                    {note.title}
                  </span>
                </div>
                <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: 0, whiteSpace: "pre-wrap" }}>
                  {note.content}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
                <span style={{ fontSize: "0.68rem", color: "var(--text-muted)", fontStyle: "italic" }}>
                  Pinned Alert
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* KPI Cards Grid / Dashboards */}
      {user.role === "SALES_ASSOCIATE" ? (
        <SalesAssociateDashboard 
          userName={user.name || "OPERATOR"}
          teamLeadName={user.teamLeadName}
          initialStats={{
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
          }}
        />
      ) : user.role === "TEAM_LEAD" ? (
        <TeamLeadDashboard 
          userName={user.name || "OPERATOR"}
          combinedStats={combinedStats}
          personalStats={tlPersonalStats}
          globalFeed={tlGlobalFeed}
        />
      ) : (
        <>
          {/* Operations & IT Telemetry Analytics Widget */}
          <ITTelemetryWidget data={telemetryData} />

          {/* New Top-Level Global KPI Row */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "1.5rem",
            marginBottom: "1.5rem"
          }}>
            {/* Card 1: TOTAL ACCOUNTS (OVERALL) */}
            <div className="glass-panel kpi-card kpi-info" style={{
              background: "linear-gradient(135deg, #0250A1 0%, #0077B6 100%)",
              color: "#FFFFFF",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              boxShadow: "0 8px 32px rgba(2, 80, 161, 0.15)"
            }}>
              <div className="kpi-card-glow" style={{ opacity: 0.1 }}></div>
              <div className="kpi-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="kpi-title" style={{ color: "rgba(255, 255, 255, 0.8)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                  Total Accounts (Overall)
                </span>
                <div className="kpi-icon-wrapper" style={{ background: "rgba(255, 255, 255, 0.1)", color: "#FFFFFF" }}>
                  <Database size={16} />
                </div>
              </div>
              <div className="kpi-value" style={{ fontSize: "2.5rem", fontWeight: 800, margin: "0.5rem 0", color: "#FFFFFF" }}>
                {totalAccounts}
              </div>
              <div className="kpi-footer" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.1)", paddingTop: "0.5rem", fontSize: "0.72rem", color: "rgba(255, 255, 255, 0.6)" }}>
                <span>Company-wide aggregated accounts database</span>
              </div>
            </div>

            {/* Card 2: TOTAL OFFICE TARGET */}
            <div className="glass-panel kpi-card kpi-info" style={{
              background: "linear-gradient(135deg, #D4AF37 0%, #AA8F24 100%)",
              color: "#FFFFFF",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              boxShadow: "0 8px 32px rgba(212, 175, 55, 0.15)"
            }}>
              <div className="kpi-card-glow" style={{ opacity: 0.1 }}></div>
              <div className="kpi-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="kpi-title" style={{ color: "rgba(255, 255, 255, 0.8)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                  Total Office Target
                </span>
                <div className="kpi-icon-wrapper" style={{ background: "rgba(255, 255, 255, 0.1)", color: "#FFFFFF" }}>
                  <Target size={16} />
                </div>
              </div>
              <div className="kpi-value" style={{ fontSize: "2.5rem", fontWeight: 800, margin: "0.5rem 0", color: "#FFFFFF" }}>
                {totalOfficeTarget}
              </div>
              <div className="kpi-footer" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.1)", paddingTop: "0.5rem", fontSize: "0.72rem", color: "rgba(255, 255, 255, 0.6)" }}>
                <span>Combined operational goals of {companyTeamLeadsCount} team lead{companyTeamLeadsCount === 1 ? "" : "s"}</span>
              </div>
            </div>
          </div>

          {/* Row 2: Facebook Dedicated Operations */}
          <div className="glass-panel" style={{
            padding: "1.5rem",
            background: "rgba(20, 18, 38, 0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            borderRadius: "12px",
            boxShadow: "var(--shadow-premium)",
            marginBottom: "2.25rem"
          }}>
            <div style={{
              borderLeft: "4px solid #0250A1",
              paddingLeft: "0.75rem",
              paddingBottom: "0.5rem",
              borderBottom: "1px solid var(--border-dim)",
              marginBottom: "1.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.15rem"
            }}>
              <h2 style={{
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "var(--text-primary)",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                margin: 0
              }}>
                FACEBOOK DEDICATED OPERATIONS
              </h2>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Company-wide Facebook account status and distribution metrics
              </span>
            </div>

            {/* Tier 1: Pool Status Metrics (3 Columns) */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "1.25rem",
              marginBottom: "1.25rem"
            }}>
              {/* Card 1: TOTAL FB ACCOUNTS */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-info" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Total FB Accounts</span>
                    <div className="kpi-icon-wrapper"><Database size={16} /></div>
                  </div>
                  <div className="kpi-value">{itTotalFbAccounts}</div>
                  <div className="kpi-footer">
                    <span>Active company registry</span>
                  </div>
                </div>
              </Link>

              {/* Card 2: FB ACTIVE ACCOUNTS */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&status=ACTIVE`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-success" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">FB Active Accounts</span>
                    <div className="kpi-icon-wrapper"><CheckCircle size={16} /></div>
                  </div>
                  <div className="kpi-value">{itFbActiveAccounts}</div>
                  <div className="kpi-footer">
                    <span>Operational readiness: {itTotalFbAccounts > 0 ? Math.round((itFbActiveAccounts / itTotalFbAccounts) * 100) : 0}%</span>
                  </div>
                </div>
              </Link>

              {/* Card 3: TOTAL UNVERIFIED ACCOUNTS */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&search=Unverified`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-warning" style={{ height: "100%", display: "flex", flexDirection: "column" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Total Unverified Accounts</span>
                    <div className="kpi-icon-wrapper"><Clock size={16} /></div>
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", margin: "0.5rem 0" }}>
                    <div className="kpi-value" style={{ margin: 0 }}>{itFbUnverifiedAccounts}</div>
                    <div style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      background: "rgba(245, 158, 11, 0.08)",
                      border: "1px solid rgba(245, 158, 11, 0.25)",
                      borderRadius: "6px",
                      padding: "0.15rem 0.45rem",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: "#D97706"
                    }}
                    title="Estimated verification cost based on configuration"
                    >
                      <Coins size={11} />
                      <span>Est. Cost: {(itFbUnverifiedAccounts * facebookCost).toLocaleString()} PKR</span>
                      <span style={{ marginLeft: "0.2rem", fontSize: "0.65rem", opacity: 0.8, cursor: "help" }} title={`Rate: ${facebookCost} PKR / account`}>ⓘ</span>
                    </div>
                  </div>
                  <div className="kpi-footer" style={{ marginTop: "auto" }}>
                    <span>Profiles awaiting setup</span>
                  </div>
                </div>
              </Link>
            </div>

            {/* Tier 2: Operational Issues & Blockers (4 Columns) */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1.25rem"
            }}>
              {/* Card 4: FB MARKETPLACE ISSUE */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&search=Marketplace+Issue`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-warning" style={{
                  height: "100%",
                  borderLeft: "4px solid #F59E0B"
                }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Fb Marketplace Issue</span>
                    <div className="kpi-icon-wrapper" style={{ color: "#F59E0B" }}><Store size={16} /></div>
                  </div>
                  <div className="kpi-value" style={{ color: "#F59E0B" }}>{itFbMarketplaceIssues}</div>
                  <div className="kpi-footer">
                    <span>Accounts with marketplace blocks</span>
                  </div>
                </div>
              </Link>

              {/* Card 5: FB IDENTITY ACCOUNTS */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&search=Identity+Issue`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-info" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">FB Identity Accounts</span>
                    <div className="kpi-icon-wrapper"><AlertTriangle size={16} /></div>
                  </div>
                  <div className="kpi-value">{itFbIdentityAccounts}</div>
                  <div className="kpi-footer">
                    <span>Locked under checkpoints</span>
                  </div>
                </div>
              </Link>

              {/* Card 6: FB CODE ISSUE */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&search=Code+Issue`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-purple" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">FB Code Issue</span>
                    <div className="kpi-icon-wrapper"><KeyRound size={16} /></div>
                  </div>
                  <div className="kpi-value" style={{ color: "#8B5CF6" }}>{itFbCodeIssues}</div>
                  <div className="kpi-footer">
                    <span>Awaiting 2FA / Login codes</span>
                  </div>
                </div>
              </Link>

              {/* Card 7: SUSPENDED MARKETPLACES */}
              <Link href={`/master-accounts-pool?platform=${fbPlatform?.id || "ALL"}&search=Suspended`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-warning" style={{
                  height: "100%",
                  borderLeft: "4px solid #F59E0B"
                }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Suspended Marketplaces</span>
                    <div className="kpi-icon-wrapper" style={{ color: "#F59E0B" }}><MinusCircle size={16} /></div>
                  </div>
                  <div className="kpi-value" style={{ color: "#F59E0B" }}>{itFbSuspendedMarketplaces}</div>
                  <div className="kpi-footer">
                    <span>Suspended platform entities</span>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* Row 3: Vinted Dedicated Operations */}
          <div className="glass-panel" style={{
            padding: "1.5rem",
            background: "rgba(20, 18, 38, 0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            borderRadius: "12px",
            boxShadow: "var(--shadow-premium)",
            marginBottom: "2.25rem"
          }}>
            <div style={{
              borderLeft: "4px solid #EF4444",
              paddingLeft: "0.75rem",
              paddingBottom: "0.5rem",
              borderBottom: "1px solid var(--border-dim)",
              marginBottom: "1.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.15rem"
            }}>
              <h2 style={{
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "var(--text-primary)",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                margin: 0
              }}>
                VINTED DEDICATED OPERATIONS
              </h2>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Company-wide Vinted account status and distribution metrics
              </span>
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: "1.25rem"
            }}>
              {/* Card 1: TOTAL VINTED ACCOUNTS */}
              <Link href={`/master-accounts-pool?platform=${vintedPlatform?.id || "ALL"}`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-info" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Total Vinted Accounts</span>
                    <div className="kpi-icon-wrapper"><Database size={16} /></div>
                  </div>
                  <div className="kpi-value">{itTotalVintedAccounts}</div>
                  <div className="kpi-footer">
                    <span>Active company Vinted pool</span>
                  </div>
                </div>
              </Link>

              {/* Card 2: VINTED VERIFIED */}
              <Link href={`/master-accounts-pool?platform=${vintedPlatform?.id || "ALL"}`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-success" style={{ height: "100%" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Vinted Verified</span>
                    <div className="kpi-icon-wrapper"><ShieldCheck size={16} /></div>
                  </div>
                  <div className="kpi-value">{itVintedVerified}</div>
                  <div className="kpi-footer">
                    <span>Cleared operational profiles</span>
                  </div>
                </div>
              </Link>

              {/* Card 3: VINTED UNVERIFIED */}
              <Link href={`/master-accounts-pool?platform=${vintedPlatform?.id || "ALL"}`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-warning" style={{ height: "100%", display: "flex", flexDirection: "column" }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Vinted Unverified</span>
                    <div className="kpi-icon-wrapper"><Clock size={16} /></div>
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", margin: "0.5rem 0" }}>
                    <div className="kpi-value" style={{ margin: 0 }}>{itVintedUnverified}</div>
                    <div style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      background: "rgba(245, 158, 11, 0.08)",
                      border: "1px solid rgba(245, 158, 11, 0.25)",
                      borderRadius: "6px",
                      padding: "0.15rem 0.45rem",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: "#D97706"
                    }}
                    title="Estimated verification cost based on configuration"
                    >
                      <Coins size={11} />
                      <span>Est. Cost: {(itVintedUnverified * vintedCost).toLocaleString()} PKR</span>
                      <span style={{ marginLeft: "0.2rem", fontSize: "0.65rem", opacity: 0.8, cursor: "help" }} title={`Rate: ${vintedCost} PKR / account`}>ⓘ</span>
                    </div>
                  </div>
                  <div className="kpi-footer" style={{ marginTop: "auto" }}>
                    <span>Awaiting setup details</span>
                  </div>
                </div>
              </Link>

              {/* Card 4: VINTED SUSPENDED */}
              <Link href={`/master-accounts-pool?platform=${vintedPlatform?.id || "ALL"}&search=Suspended`} style={{ textDecoration: "none", cursor: "pointer", display: "block" }}>
                <div className="glass-panel kpi-card kpi-danger" style={{
                  height: "100%",
                  borderLeft: "4px solid #EF4444"
                }}>
                  <div className="kpi-card-glow"></div>
                  <div className="kpi-header">
                    <span className="kpi-title">Vinted Suspended</span>
                    <div className="kpi-icon-wrapper" style={{ color: "#EF4444" }}><MinusCircle size={16} /></div>
                  </div>
                  <div className="kpi-value" style={{ color: "#EF4444" }}>{itVintedSuspended}</div>
                  <div className="kpi-footer">
                    <span>Awaiting IT intervention</span>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* New Section: Team-Wise Operations Breakdown Blocks */}
          <div style={{ marginBottom: "1rem", marginTop: "3rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              TEAM-WISE OPERATIONS BREAKDOWN
            </h2>
          </div>

          <TeamWiseBreakdown
            initialTeamLeadsStats={teamLeadsStats}
            allSalesAssociates={allSalesAssociates}
            allTeamLeads={companyTeamLeadsList.map(tl => ({ id: tl.id, name: tl.name }))}
            currentUserRole={user.role}
          />
        </>
      )}

      {["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(user.role) && (
        <PendingOnboardingList pendingUsers={pendingUsers} />
      )}
    </DashboardLayout>
  );
}
