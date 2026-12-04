"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Database,
  ShieldCheck,
  CheckCircle,
  ShieldAlert,
  AlertCircle,
  HelpCircle,
  Target,
  UserCheck,
  KeyRound,
  Plus,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import KpiCard from "@/components/KpiCard";

interface Stats {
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

interface SalesAssociateDashboardProps {
  initialStats: Stats;
  userName: string;
  teamLeadName?: string | null;
}

type PlatformTab = "all" | "facebook" | "vinted" | "gumtree";

export default function SalesAssociateDashboard({
  initialStats,
  userName,
  teamLeadName,
}: SalesAssociateDashboardProps) {
  const [stats, setStats] = useState<Stats>(initialStats);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState<PlatformTab>("all");

  const formatNumber = (num: number | string | null | undefined): string => {
    if (num === null || num === undefined) return "0";
    const n = typeof num === "string" ? parseInt(num, 10) : num;
    if (isNaN(n)) return num.toString();
    return n.toString();
  };

  useEffect(() => {
    const pollInterval = setInterval(async () => {
      if (document.hidden) return;
      try {
        setIsSyncing(true);
        const res = await fetch("/api/dashboard/stats");
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch (err) {
        console.error("Failed to sync dashboard stats:", err);
      } finally {
        setTimeout(() => setIsSyncing(false), 800);
      }
    }, 30000);

    return () => clearInterval(pollInterval);
  }, []);

  const tabs: { id: PlatformTab; label: string; count?: number }[] = [
    { id: "all", label: "All Platforms", count: stats.saTotalAccounts },
    { id: "facebook", label: "Facebook", count: stats.fbTotal },
    { id: "vinted", label: "Vinted", count: stats.vintedTotal },
    { id: "gumtree", label: "Gumtree", count: stats.gumtreeTotal },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Welcome Area & Overall Operations Card */}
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
            WELCOME BACK, {userName.toUpperCase()}
          </h1>
          <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
            Current node operations running at normal threshold parameters.
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          {teamLeadName && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.4rem 0.85rem",
                background: "rgba(56, 189, 248, 0.1)",
                border: "1px solid rgba(56, 189, 248, 0.25)",
                borderRadius: "8px",
                height: "36px",
              }}
            >
              <UserCheck size={14} style={{ color: "var(--gold-primary)" }} />
              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700 }}>
                Reporting To:{" "}
                <span style={{ color: "var(--gold-primary)", fontWeight: 800 }}>
                  {teamLeadName}
                </span>
              </span>
            </div>
          )}

          <Link
            href="/accounts"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.4rem 0.85rem",
              background: "rgba(56, 189, 248, 0.08)",
              border: "1px solid rgba(56, 189, 248, 0.2)",
              borderRadius: "8px",
              height: "36px",
              textDecoration: "none",
            }}
          >
            <Database size={14} style={{ color: "var(--gold-primary)" }} />
            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700 }}>
              Total Accounts:{" "}
              <span style={{ color: "var(--gold-primary)", fontWeight: 800 }}>
                {formatNumber(stats.saTotalAccounts)}
              </span>
            </span>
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
              letterSpacing: "0.02em",
            }}
          >
            <Plus size={14} /> Manage Accounts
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

      {/* Platform Filter Tabs */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        {tabs.map((tab) => {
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
                padding: "0.5rem 1rem",
                borderRadius: "10px",
                border: isActive
                  ? "1px solid rgba(56, 189, 248, 0.45)"
                  : "1px solid rgba(255, 255, 255, 0.08)",
                background: isActive
                  ? "rgba(56, 189, 248, 0.15)"
                  : "rgba(20, 18, 38, 0.65)",
                color: isActive ? "#38BDF8" : "var(--text-secondary)",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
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
                  {formatNumber(tab.count)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Section: Facebook Operations */}
      {(activeTab === "all" || activeTab === "facebook") && (
        <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
              Facebook Operations
            </h2>
          </div>
          <div className="kpi-grid">
            <KpiCard
              title="FB Total Acc."
              value={formatNumber(stats.fbTotal)}
              subtitle="Facebook registered accounts"
              variant="info"
              icon={<Database size={18} />}
              href="/accounts?platform=Facebook"
            />
            <KpiCard
              title="FB Active Acc."
              value={formatNumber(stats.fbActive)}
              subtitle="Live operational nodes"
              variant="success"
              icon={<CheckCircle size={18} />}
              href="/accounts?platform=Facebook&status=SORTED"
            />
            <KpiCard
              title="FB Unverified Acc."
              value={formatNumber(stats.fbUnverified)}
              subtitle="Awaiting verification submit"
              variant="warning"
              icon={<ShieldAlert size={18} />}
              href="/accounts?platform=Facebook&status=UNVERIFIED"
            />
            <KpiCard
              title="FB Marketplace Issue"
              value={formatNumber(stats.fbMarketplace)}
              subtitle="Platform level rejections"
              variant="danger"
              icon={<AlertCircle size={18} />}
              footerColor={stats.fbMarketplace > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              href="/accounts?platform=Facebook&status=MARKETPLACE_ISSUE"
            />
            <KpiCard
              title="FB Identity Issue"
              value={formatNumber(stats.fbIdentity)}
              subtitle="Verification hold status"
              variant="danger"
              icon={<HelpCircle size={18} />}
              footerColor={stats.fbIdentity > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              href="/accounts?platform=Facebook&status=IDENTITY_ISSUE"
            />
            <KpiCard
              title="FB Code Issue"
              value={formatNumber(stats.fbCode)}
              subtitle="Awaiting 2FA / Login codes"
              variant="purple"
              icon={<KeyRound size={18} />}
              valueColor="#8B5CF6"
              footerColor={stats.fbCode > 0 ? "#8B5CF6" : "var(--text-muted)"}
              href="/accounts?platform=Facebook&status=CODE_ISSUE"
            />
            <KpiCard
              title="Target to Maintain"
              value={formatNumber(stats.fbTarget)}
              subtitle="Monthly FB quota target"
              variant="warning"
              icon={<Target size={18} />}
              progress={{ current: stats.fbActive, target: stats.fbTarget }}
            />
            <KpiCard
              title="Total Suspended Acc."
              value={formatNumber(stats.fbSuspended)}
              subtitle="Active database suspensions"
              variant="danger"
              icon={<ShieldAlert size={18} />}
              footerColor={stats.fbSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              href="/accounts?platform=Facebook&status=SUSPENDED"
            />
          </div>
        </div>
      )}

      {/* Section: Vinted Operations */}
      {(activeTab === "all" || activeTab === "vinted") && (
        <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
              Vinted Operations
            </h2>
          </div>
          <div className="kpi-grid">
            <KpiCard
              title="Vinted Total Accounts"
              value={formatNumber(stats.vintedTotal)}
              subtitle="Vinted registered accounts"
              variant="info"
              icon={<Database size={18} />}
              href="/accounts?platform=Vinted"
            />
            <KpiCard
              title="Vinted Verified"
              value={formatNumber(stats.vintedVerified)}
              subtitle={`Verification rate: ${stats.vintedTotal > 0 ? Math.round((stats.vintedVerified / stats.vintedTotal) * 100) : 0}%`}
              variant="success"
              icon={<ShieldCheck size={18} />}
              href="/accounts?platform=Vinted&status=VERIFIED"
            />
            <KpiCard
              title="Vinted Unverified"
              value={formatNumber(stats.vintedUnverified)}
              subtitle="Awaiting verification submit"
              variant="warning"
              icon={<ShieldAlert size={18} />}
              href="/accounts?platform=Vinted&status=UNVERIFIED"
            />
            <KpiCard
              title="Vinted Suspended Accounts"
              value={formatNumber(stats.vintedSuspended)}
              subtitle="Active database suspensions"
              variant="danger"
              icon={<ShieldAlert size={18} />}
              footerColor={stats.vintedSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              href="/accounts?platform=Vinted&status=SUSPENDED"
            />
          </div>
        </div>
      )}

      {/* Section: Gumtree Operations */}
      {(activeTab === "all" || activeTab === "gumtree") && (
        <div className="glass-panel" style={{ padding: "1.5rem", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--gold-primary)", letterSpacing: "0.06em", textTransform: "uppercase", margin: 0 }}>
              Gumtree Operations
            </h2>
          </div>
          <div className="kpi-grid">
            <KpiCard
              title="Gumtree Total Accounts"
              value={formatNumber(stats.gumtreeTotal)}
              subtitle="Gumtree registered accounts"
              variant="info"
              icon={<Database size={18} />}
              href="/accounts?platform=Gumtree"
            />
            <KpiCard
              title="Gumtree Verified"
              value={formatNumber(stats.gumtreeVerified)}
              subtitle={`Verification rate: ${stats.gumtreeTotal > 0 ? Math.round((stats.gumtreeVerified / stats.gumtreeTotal) * 100) : 0}%`}
              variant="success"
              icon={<ShieldCheck size={18} />}
              href="/accounts?platform=Gumtree&status=VERIFIED"
            />
            <KpiCard
              title="Gumtree Unverified"
              value={formatNumber(stats.gumtreeUnverified)}
              subtitle="Awaiting verification submit"
              variant="warning"
              icon={<ShieldAlert size={18} />}
              href="/accounts?platform=Gumtree&status=UNVERIFIED"
            />
            <KpiCard
              title="Gumtree Suspended Accounts"
              value={formatNumber(stats.gumtreeSuspended)}
              subtitle="Active database suspensions"
              variant="danger"
              icon={<ShieldAlert size={18} />}
              footerColor={stats.gumtreeSuspended > 0 ? "var(--color-danger)" : "var(--text-muted)"}
              href="/accounts?platform=Gumtree&status=SUSPENDED"
            />
          </div>
        </div>
      )}
    </div>
  );
}
