"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type KpiVariant = "info" | "success" | "warning" | "danger" | "purple";

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  variant?: KpiVariant;
  icon: React.ReactNode;
  href?: string;
  valueColor?: string;
  footerColor?: string;
  progress?: {
    current: number;
    target: number;
  };
  style?: React.CSSProperties;
}

export default function KpiCard({
  title,
  value,
  subtitle,
  variant = "info",
  icon,
  href,
  valueColor,
  footerColor,
  progress,
  style,
}: KpiCardProps) {
  const pct =
    progress && progress.target > 0
      ? Math.round((progress.current / progress.target) * 100)
      : 0;

  const content = (
    <div
      className={`glass-panel kpi-card kpi-${variant}`}
      style={{
        cursor: href ? "pointer" : undefined,
        height: "100%",
        ...style,
      }}
    >
      <div className="kpi-card-glow"></div>
      <div className="kpi-header">
        <span className="kpi-title">{title}</span>
        <div className="kpi-icon-wrapper">{icon}</div>
      </div>
      <div
        className="kpi-value"
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value}
      </div>

      {progress ? (
        <div
          className="kpi-footer"
          style={{
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "0.35rem",
            width: "100%",
          }}
        >
          {subtitle && <span>{subtitle}</span>}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%" }}>
            <div
              style={{
                flex: 1,
                height: "6px",
                background: "rgba(255, 255, 255, 0.08)",
                borderRadius: "99px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.min(100, pct)}%`,
                  background: progress.current >= progress.target ? "#10B981" : "#F59E0B",
                  borderRadius: "99px",
                  transition: "width 0.6s ease",
                }}
              ></div>
            </div>
            <span
              style={{
                fontSize: "0.68rem",
                color: "var(--text-secondary)",
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              {progress.current}/{progress.target} ({pct}%)
            </span>
          </div>
        </div>
      ) : (
        <div
          className="kpi-footer"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            color: footerColor || undefined,
          }}
        >
          <span>{subtitle}</span>
          {href && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.15rem",
                fontSize: "0.68rem",
                fontWeight: 700,
                color: "var(--gold-primary)",
                opacity: 0.85,
                whiteSpace: "nowrap",
                marginLeft: "0.5rem",
              }}
            >
              View <ArrowUpRight size={12} />
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        style={{
          textDecoration: "none",
          color: "inherit",
          display: "block",
          height: "100%",
        }}
      >
        {content}
      </Link>
    );
  }

  return content;
}
