"use client";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Database,
  ShieldCheck,
  CheckCircle,
  ShieldAlert,
  AlertCircle,
  HelpCircle,
  Target,
  ShieldX,
  KeyRound,
  Search,
  ClipboardCheck,
  Plus,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import KpiCard from "@/components/KpiCard";

interface CombinedStats {
  totalCombinedAccounts: number;
  combinedFbTarget: number;
  fbTotalCombined: number;
  fbActiveCombined: number;
  fbVerifiedCombined: number;
  fbUnverifiedCombined: number;
  fbMarketplaceCombined: number;
  fbIdentityCombined: number;
  fbCodeCombined: number;
  vintedTotalCombined: number;
  vintedVerifiedCombined: number;
  vintedUnverifiedCombined: number;
  vintedSuspendedCombined: number;
}

interface PersonalStats {
  saTotalAccounts: number;
  fbTotal: number;
  fbActive: number;
  fbVerified: number;
  fbUnverified: number;
  fbMarketplace: number;
  fbIdentity: number;
  fbCode: number;
  fbSuspended: number;
  fbTarget: number;
  vintedTotal: number;
  vintedVerified: number;
  vintedUnverified: number;
  vintedSuspended: number;
  gumtreeTotal: number;
  gumtreeVerified: number;
  gumtreeUnverified: number;
  gumtreeSuspended: number;
}

interface TeamLeadDashboardProps {
  userName: string;
  combinedStats: CombinedStats;
  personalStats: PersonalStats;
  globalFeed: any[];
}

type WorkspaceTab = "team" | "feed" | "personal";
type FeedStatusFilter = "ALL" | "PENDING_TL" | "FORWARDED_TO_IT" | "SORTED" | "REJECTED";

export default function TeamLeadDashboard({
  userName,
  combinedStats,
  personalStats,
  globalFeed,
}: TeamLeadDashboardProps) {
  const router = useRouter();
  const [isSyncing, setIsSyncing] = useState(false);
  const [, startTransition] = useTransition();
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("team");
  const [feedStatusFilter, setFeedStatusFilter] = useState<FeedStatusFilter>("ALL");
  const [feedSearch, setFeedSearch] = useState("");

  const formatNumber = (num: number | string | null | undefined): string => {
    if (num === null || num === undefined) return "0";
    const n = typeof num === "string" ? parseInt(num, 10) : num;
    if (isNaN(n)) return num.toString();
    return n.toString();
  };

  useEffect(() => {
    const pollInterval = setInterval(() => {
      if (document.hidden) return;
      setIsSyncing(true);
      startTransition(() => {
        router.refresh();
      });
      setTimeout(() => setIsSyncing(false), 800);
    }, 30000);

    return () => clearInterval(pollInterval);
  }, [router]);

  const getStatusStyle = (acc: any) => {
    if (acc.status === "PENDING_TL") {
      return {
        color: "#60A5FA",
        text: "Requested to TL",
        bg: "rgba(96, 165, 250, 0.1)",
        border: "rgba(96, 165, 250, 0.3)",
      };
    }
    if (acc.status === "FORWARDED_TO_IT") {
      if (acc.user_account_createdByIdTouser?.role === "TEAM_LEAD") {
        return {
          color: "#A78BFA",
          text: "Direct to IT",
          bg: "rgba(167, 139, 250, 0.1)",
          border: "rgba(167, 139, 250, 0.3)",
        };
      }
      const tlName = acc.user_account_updatedByIdTouser?.name || "TL";
      return {
        color: "#A78BFA",
        text: `Approved by TL (${tlName})`,
        bg: "rgba(167, 139, 250, 0.1)",
        border: "rgba(167, 139, 250, 0.3)",
      };
    }
    if (acc.status === "IT_PENDING") {
      return {
        color: "#F59E0B",
        text: "Pending",
        bg: "rgba(245, 158, 11, 0.1)",
        border: "rgba(245, 158, 11, 0.3)",
      };
    }
    if (acc.status === "SORTED") {
      const issue = acc.issueType || "Active";
      if (issue === "Active") {
        return {
          color: "#22C55E",
          text: "Active",
          bg: "rgba(34, 197, 94, 0.1)",
          border: "rgba(34, 197, 94, 0.3)",
        };
      }
      if (issue === "Marketplace Issue") {
        return {
          color: "var(--color-warning)",
          text: "Marketplace Issue",
          bg: "rgba(245, 158, 11, 0.1)",
          border: "rgba(245, 158, 11, 0.3)",
        };
      }
      if (issue === "Suspended" || issue === "Suspension Issue") {
        return {
          color: "var(--color-danger)",
          text: "Suspension Issue",
          bg: "rgba(239, 68, 68, 0.1)",
          border: "rgba(239, 68, 68, 0.3)",
        };
      }
      if (issue === "Identity Issue") {
        return {
          color: "#60A5FA",
          text: "Identity Issue",
          bg: "rgba(56, 189, 248, 0.1)",
          border: "rgba(56, 189, 248, 0.3)",
        };
      }
      if (issue === "Code Issue") {
        return {
          color: "#A78BFA",
          text: "Code Issue",
          bg: "rgba(139, 92, 246, 0.12)",
          border: "rgba(139, 92, 246, 0.3)",
        };
      }
    }
    if (acc.status === "REJECTED") {
      return {
        color: "var(--color-danger)",
        text: "Rejected by TL",
        bg: "rgba(239, 68, 68, 0.1)",
        border: "rgba(239, 68, 68, 0.3)",
      };
    }
    return {
      color: "var(--text-secondary)",
      text: acc.status.replace(/_/g, " "),
      bg: "rgba(255, 255, 255, 0.04)",
      border: "var(--border-dim)",
    };
  };

  const filteredAndSortedFeed = useMemo(() => {
    const q = feedSearch.trim().toLowerCase();
    return [...globalFeed]
      .filter((acc) => {
        if (feedStatusFilter !== "ALL" && acc.status !== feedStatusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          (acc.serialCode || "").toLowerCase().includes(q) ||
          (acc.idName || "").toLowerCase().includes(q) ||
          (acc.platform?.name || "").toLowerCase().includes(q) ||
          (acc.user_account_createdByIdTouser?.name || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
      });
  }, [globalFeed, feedStatusFilter, feedSearch, sortOrder]);

  const pendingTLCount = useMemo(
    () => globalFeed.filter((acc) => acc.status === "PENDING_TL").length,
    [globalFeed]
  );

  const workspaceTabs: { id: WorkspaceTab; label: string; badge?: number }[] = [
    { id: "team", label: "Team Console", badge: combinedStats.totalCombinedAccounts },
    { id: "feed", label: "Activity Feed", badge: globalFeed.length },
    { id: "personal", label: "Personal Workspace", badge: personalStats.saTotalAccounts },
  ];

  const feedFilters: { id: FeedStatusFilter; label: string }[] = [
    { id: "ALL", label: "All" },
    { id: "PENDING_TL", label: "Pending TL" },
    { id: "FORWARDED_TO_IT", label: "Forwarded to IT" },
    { id: "SORTED", label: "Sorted" },
    { id: "REJECTED", label: "Rejected" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .fb-team-grid-forced {
          display: grid !important;
          grid-template-columns: repeat(1, minmax(0, 1fr)) !important;
          gap: 1.25rem !important;
        }
        .vinted-team-grid-forced {
          display: grid !important;
          grid-template-columns: repeat(1, minmax(0, 1fr)) !important;
          gap: 1.25rem !important;
        }
        @media (min-width: 768px) {
          .fb-team-grid-forced {
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) !important;
          }
          .vinted-team-grid-forced {
            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
          }
        }
      `,
        }}
      />

      {/* Welcome Area & Quick Actions */}
      <div
        className="glass-panel"
        style={{
          padding: "1.5rem 2rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1.25rem",
          position: "relative",
          zIndex: 50,
          background: "rgba(20, 18, 38, 0.75)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255, 255, 255, 0.09)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <h1 className="text-gold-gradient" style={{ fontSize: "1.5rem", fontWeight: 800, margin: 0 }}>
            TEAM CONSOLE: {userName.toUpperCase()}
          </h1>
          <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
            Aggregated team dashboard with global operations activity feeds.
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link
            href="/pending"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              padding: "0 0.9rem",
              height: "36px",
              borderRadius: "8px",
              background: "rgba(56, 189, 248, 0.12)",
              border: "1px solid rgba(56, 189, 248, 0.3)",
              color: "#38BDF8",
              fontSize: "0.75rem",
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            <ClipboardCheck size={14} />
            Review Pending{pendingTLCount > 0 ? ` (${pendingTLCount})` : ""}
          </Link>

          <Link
            href="/accounts"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0 0.9rem",
              height: "36px",
              borderRadius: "8px",
              background: "var(--gold-gradient)",
              color: "#0B0916",
              fontSize: "0.75rem",
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            <Plus size={14} /> My Accounts
          </Link>

          {/* Single consolidated live sync pill */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              padding: "0.35rem 0.7rem",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.1)",
              border: "1px solid rgba(16, 185, 129, 0.25)",
              fontSize: "0.72rem",
              fontWeight: 700,
              color: "#10B981",
            }}
            title={isSyncing ? "Syncing..." : "Live Connected"}
          >
            <span
              className="animate-pulse"
              style={{
                width: "7px",
                height: "7px",
                background: "#10B981",
                borderRadius: "50%",
                boxShadow: "0 0 8px #10B981",
              }}
            ></span>
            {isSyncing ? "Syncing..." : "Live"}
          </div>

          <NotificationBell />
        </div>
      </div>

      {/* Workspace View Switcher Tabs */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        {workspaceTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.55rem 1.05rem",
                borderRadius: "10px",
                border: isActive
                  ? "1px solid rgba(56, 189, 248, 0.45)"
                  : "1px solid rgba(255, 255, 255, 0.08)",
                background: isActive
                  ? "rgba(56, 189, 248, 0.15)"
                  : "rgba(20, 18, 38, 0.65)",
                color: isActive ? "#38BDF8" : "var(--text-secondary)",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  style={{
                    padding: "0.1rem 0.45rem",
                    borderRadius: "999px",
                    fontSize: "0.7rem",
                    background: isActive
                      ? "rgba(56, 189, 248, 0.25)"
                      : "rgba(255, 255, 255, 0.07)",
                    color: isActive ? "#FFFFFF" : "var(--text-muted)",
                  }}
                >
                  {formatNumber(tab.badge)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAM CONSOLE */}
      {activeTab === "team" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Row 1: Overview & Goals */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Team Overview & Goals
              </h2>
            </div>
            <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1.25rem" }}>
              <KpiCard
                title="Total Combined Accounts"
                value={formatNumber(combinedStats.totalCombinedAccounts)}
                subtitle="Collective team-wide accounts"
                variant="info"
                icon={<Database size={18} />}
                style={{ margin: 0 }}
              />
              <KpiCard
                title="Total Target to Maintain"
                value={formatNumber(combinedStats.combinedFbTarget)}
                subtitle="Combined FB active target progress"
                variant="warning"
                icon={<Target size={18} />}
                progress={{
                  current: combinedStats.fbActiveCombined,
                  target: combinedStats.combinedFbTarget,
                }}
                style={{ margin: 0 }}
              />
            </div>
          </div>

          {/* Row 2: Facebook Team Operations */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Facebook Team Operations
              </h2>
            </div>
            <div className="fb-team-grid-forced">
              <KpiCard
                title="FB Total Accounts"
                value={formatNumber(combinedStats.fbTotalCombined)}
                subtitle="Team Facebook registered accounts"
                variant="info"
                icon={<Database size={18} />}
              />
              <KpiCard
                title="FB Active Accounts"
                value={formatNumber(combinedStats.fbActiveCombined)}
                subtitle="Active operational team accounts"
                variant="success"
                icon={<CheckCircle size={18} />}
              />
              <KpiCard
                title="FB Unverified Accounts"
                value={formatNumber(combinedStats.fbUnverifiedCombined)}
                subtitle="Awaiting verification submit"
                variant="warning"
                icon={<ShieldAlert size={18} />}
              />
              <KpiCard
                title="FB Marketplace Issue"
                value={formatNumber(combinedStats.fbMarketplaceCombined)}
                subtitle="Platform level rejections"
                variant="danger"
                icon={<AlertCircle size={18} />}
                footerColor={combinedStats.fbMarketplaceCombined > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              />
              <KpiCard
                title="FB Identity Issue"
                value={formatNumber(combinedStats.fbIdentityCombined)}
                subtitle="Verification hold status"
                variant="danger"
                icon={<HelpCircle size={18} />}
                footerColor={combinedStats.fbIdentityCombined > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              />
              <KpiCard
                title="FB Code Issue"
                value={formatNumber(combinedStats.fbCodeCombined)}
                subtitle="Awaiting 2FA / Login codes"
                variant="purple"
                icon={<KeyRound size={18} />}
                valueColor="#8B5CF6"
                footerColor={combinedStats.fbCodeCombined > 0 ? "#8B5CF6" : "var(--text-muted)"}
              />
            </div>
          </div>

          {/* Row 3: Vinted Team Operations */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Vinted Team Operations
              </h2>
            </div>
            <div className="vinted-team-grid-forced">
              <KpiCard
                title="Vinted Total Accounts"
                value={formatNumber(combinedStats.vintedTotalCombined)}
                subtitle="Vinted team registered accounts"
                variant="info"
                icon={<Database size={18} />}
              />
              <KpiCard
                title="Vinted Verified"
                value={formatNumber(combinedStats.vintedVerifiedCombined)}
                subtitle={`Verification rate: ${combinedStats.vintedTotalCombined > 0 ? Math.round((combinedStats.vintedVerifiedCombined / combinedStats.vintedTotalCombined) * 100) : 0}%`}
                variant="success"
                icon={<ShieldCheck size={18} />}
              />
              <KpiCard
                title="Vinted Unverified"
                value={formatNumber(combinedStats.vintedUnverifiedCombined)}
                subtitle="Awaiting verification submit"
                variant="warning"
                icon={<ShieldAlert size={18} />}
              />
              <KpiCard
                title="Vinted Suspended Accounts"
                value={formatNumber(combinedStats.vintedSuspendedCombined)}
                subtitle="Active database suspensions"
                variant="danger"
                icon={<ShieldAlert size={18} />}
                footerColor={combinedStats.vintedSuspendedCombined > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RECENT TEAM OPERATIONS FEED */}
      {activeTab === "feed" && (
        <div className="glass-panel table-panel">
          <div
            style={{
              padding: "1.25rem 1.5rem",
              borderBottom: "1px solid var(--border-dim)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "1rem",
            }}
          >
            <h2 style={{ fontSize: "1rem", fontWeight: 800, color: "var(--gold-primary)", textTransform: "uppercase", letterSpacing: "0.05em", margin: 0 }}>
              Recent Team Operations Feed
            </h2>

            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
              {/* Search input */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  padding: "0.35rem 0.75rem",
                  borderRadius: "8px",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                <Search size={14} style={{ color: "var(--text-muted)" }} />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder="Search serial, ID, owner..."
                  style={{
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "var(--text-primary)",
                    fontSize: "0.78rem",
                    width: "170px",
                  }}
                />
              </div>

              {/* Status filter chips */}
              {feedFilters.map((f) => {
                const active = feedStatusFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFeedStatusFilter(f.id)}
                    style={{
                      padding: "0.35rem 0.7rem",
                      borderRadius: "999px",
                      border: active
                        ? "1px solid rgba(56, 189, 248, 0.45)"
                        : "1px solid rgba(255, 255, 255, 0.08)",
                      background: active ? "rgba(56, 189, 248, 0.15)" : "transparent",
                      color: active ? "#38BDF8" : "var(--text-secondary)",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="table-container-outer">
            <table className="premium-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>ID Serial</th>
                  <th>ID Name</th>
                  <th>Ads</th>
                  <th>Verified</th>
                  <th>Status</th>
                  <th
                    onClick={() => setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))}
                    style={{ cursor: "pointer", userSelect: "none" }}
                  >
                    Date of Entry {sortOrder === "desc" ? "↓" : "↑"}
                  </th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedFeed.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      No matching team operations found.
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedFeed.map((acc) => {
                    const style = getStatusStyle(acc);
                    const isTL = acc.user_account_createdByIdTouser?.role === "TEAM_LEAD";

                    return (
                      <tr key={acc.id}>
                        <td>
                          <span className="badge developer" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
                            {acc.platform?.name}
                          </span>
                        </td>
                        <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem", color: "var(--text-primary)", fontWeight: 500 }}>
                          {acc.serialCode}
                        </td>
                        <td style={{ fontWeight: 600 }}>{acc.idName}</td>
                        <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                          {formatNumber(acc.adsPublished)} ads
                        </td>
                        <td>
                          {acc.verificationStatus === "Yes" ? (
                            <span className="badge verified" style={{ gap: "0.25rem" }}>
                              <ShieldCheck size={12} /> Yes
                            </span>
                          ) : (
                            <span className="badge suspended" style={{ gap: "0.25rem" }}>
                              <ShieldX size={12} /> No
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{
                              background: style.bg,
                              border: `1px solid ${style.border}`,
                              color: style.color,
                              fontSize: "0.7rem",
                              letterSpacing: "0.02em",
                            }}
                          >
                            {style.text}
                          </span>
                        </td>
                        <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: "1.2" }}>
                          {(() => {
                            const d = new Date(acc.createdAt);
                            const datePart = `${d.getDate()} ${d.toLocaleDateString("en-US", { month: "short" })}, ${d.getFullYear()}`;
                            const timePart = d.toLocaleTimeString("en-US", {
                              hour12: true,
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            });
                            return (
                              <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                                <span style={{ fontWeight: 600 }}>{datePart}</span>
                                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{timePart}</span>
                              </div>
                            );
                          })()}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center" }}>
                            <span style={{ fontWeight: 600, fontSize: "0.8rem" }}>
                              {acc.user_account_createdByIdTouser?.name || "N/A"}
                            </span>
                            {isTL ? (
                              <span
                                className="badge"
                                style={{
                                  background: "rgba(56, 189, 248, 0.14)",
                                  border: "1px solid rgba(56, 189, 248, 0.3)",
                                  color: "#38BDF8",
                                  fontSize: "0.65rem",
                                  padding: "0.1rem 0.45rem",
                                  marginLeft: "0.5rem",
                                  fontWeight: 700,
                                }}
                              >
                                👑 TL
                              </span>
                            ) : (
                              <span
                                className="badge"
                                style={{
                                  background: "rgba(148, 163, 184, 0.12)",
                                  border: "1px solid rgba(148, 163, 184, 0.25)",
                                  color: "var(--text-secondary)",
                                  fontSize: "0.65rem",
                                  padding: "0.1rem 0.45rem",
                                  marginLeft: "0.5rem",
                                  fontWeight: 700,
                                }}
                              >
                                👤 Associate
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONAL WORKSPACE */}
      {activeTab === "personal" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Facebook Operations */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Facebook Operations
              </h2>
            </div>
            <div className="kpi-grid">
              <KpiCard
                title="FB Total Acc."
                value={formatNumber(personalStats.fbTotal)}
                subtitle="Facebook registered accounts"
                variant="info"
                icon={<Database size={18} />}
                href="/accounts?platform=Facebook"
              />
              <KpiCard
                title="FB Active Acc."
                value={formatNumber(personalStats.fbActive)}
                subtitle="Live operational nodes"
                variant="success"
                icon={<CheckCircle size={18} />}
                href="/accounts?platform=Facebook&status=SORTED"
              />
              <KpiCard
                title="FB Unverified Acc."
                value={formatNumber(personalStats.fbUnverified)}
                subtitle="Awaiting verification submit"
                variant="warning"
                icon={<ShieldAlert size={18} />}
                href="/accounts?platform=Facebook&status=UNVERIFIED"
              />
              <KpiCard
                title="FB Marketplace Issue"
                value={formatNumber(personalStats.fbMarketplace)}
                subtitle="Platform level rejections"
                variant="danger"
                icon={<AlertCircle size={18} />}
                footerColor={personalStats.fbMarketplace > 0 ? "var(--color-danger)" : "var(--text-muted)"}
                href="/accounts?platform=Facebook&status=MARKETPLACE_ISSUE"
              />
              <KpiCard
                title="FB Identity Issue"
                value={formatNumber(personalStats.fbIdentity)}
                subtitle="Verification hold status"
                variant="danger"
                icon={<HelpCircle size={18} />}
                footerColor={personalStats.fbIdentity > 0 ? "var(--color-danger)" : "var(--text-muted)"}
                href="/accounts?platform=Facebook&status=IDENTITY_ISSUE"
              />
              <KpiCard
                title="FB Code Issue"
                value={formatNumber(personalStats.fbCode)}
                subtitle="Awaiting 2FA / Login codes"
                variant="purple"
                icon={<KeyRound size={18} />}
                valueColor="#8B5CF6"
                footerColor={personalStats.fbCode > 0 ? "#8B5CF6" : "var(--text-muted)"}
                href="/accounts?platform=Facebook&status=CODE_ISSUE"
              />
              <KpiCard
                title="Target to Maintain"
                value={formatNumber(personalStats.fbTarget)}
                subtitle="Monthly FB quota target"
                variant="warning"
                icon={<Target size={18} />}
                progress={{ current: personalStats.fbActive, target: personalStats.fbTarget }}
              />
              <KpiCard
                title="Total Suspended Acc."
                value={formatNumber(personalStats.fbSuspended)}
                subtitle="Active database suspensions"
                variant="danger"
                icon={<ShieldAlert size={18} />}
                footerColor={personalStats.fbSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
                href="/accounts?platform=Facebook&status=SUSPENDED"
              />
            </div>
          </div>

          {/* Vinted Operations */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Vinted Operations
              </h2>
            </div>
            <div className="kpi-grid">
              <KpiCard
                title="Vinted Total Accounts"
                value={formatNumber(personalStats.vintedTotal)}
                subtitle="Vinted registered accounts"
                variant="info"
                icon={<Database size={18} />}
                href="/accounts?platform=Vinted"
              />
              <KpiCard
                title="Vinted Verified"
                value={formatNumber(personalStats.vintedVerified)}
                subtitle={`Verification rate: ${personalStats.vintedTotal > 0 ? Math.round((personalStats.vintedVerified / personalStats.vintedTotal) * 100) : 0}%`}
                variant="success"
                icon={<ShieldCheck size={18} />}
                href="/accounts?platform=Vinted&status=VERIFIED"
              />
              <KpiCard
                title="Vinted Unverified"
                value={formatNumber(personalStats.vintedUnverified)}
                subtitle="Awaiting verification submit"
                variant="warning"
                icon={<ShieldAlert size={18} />}
                href="/accounts?platform=Vinted&status=UNVERIFIED"
              />
              <KpiCard
                title="Vinted Suspended Accounts"
                value={formatNumber(personalStats.vintedSuspended)}
                subtitle="Active database suspensions"
                variant="danger"
                icon={<ShieldAlert size={18} />}
                footerColor={personalStats.vintedSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
                href="/accounts?platform=Vinted&status=SUSPENDED"
              />
            </div>
          </div>

          {/* Gumtree Operations */}
          <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
                Gumtree Operations
              </h2>
            </div>
            <div className="kpi-grid">
              <KpiCard
                title="Gumtree Total Accounts"
                value={formatNumber(personalStats.gumtreeTotal)}
                subtitle="Gumtree registered accounts"
                variant="info"
                icon={<Database size={18} />}
                href="/accounts?platform=Gumtree"
              />
              <KpiCard
                title="Gumtree Verified"
                value={formatNumber(personalStats.gumtreeVerified)}
                subtitle={`Verification rate: ${personalStats.gumtreeTotal > 0 ? Math.round((personalStats.gumtreeVerified / personalStats.gumtreeTotal) * 100) : 0}%`}
                variant="success"
                icon={<ShieldCheck size={18} />}
                href="/accounts?platform=Gumtree&status=VERIFIED"
              />
              <KpiCard
                title="Gumtree Unverified"
                value={formatNumber(personalStats.gumtreeUnverified)}
                subtitle="Awaiting verification submit"
                variant="warning"
                icon={<ShieldAlert size={18} />}
                href="/accounts?platform=Gumtree&status=UNVERIFIED"
              />
              <KpiCard
                title="Gumtree Suspended Accounts"
                value={formatNumber(personalStats.gumtreeSuspended)}
                subtitle="Active database suspensions"
                variant="danger"
                icon={<ShieldAlert size={18} />}
                footerColor={personalStats.gumtreeSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
                href="/accounts?platform=Gumtree&status=SUSPENDED"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
