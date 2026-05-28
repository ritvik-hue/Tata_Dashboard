import type { ReactNode } from "react";
import { Link, type ToOptions } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";

type Accent = "primary" | "warning" | "down" | "running";

const ACCENT_COLOR: Record<Accent, string> = {
  primary: "var(--text-brand-default)",
  warning: "var(--text-warning-default)",
  down: "var(--text-error-default)",
  running: "var(--text-positive-default)",
};

interface KpiCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  accent?: Accent;
  icon?: ReactNode;
  to?: string;
  search?: Record<string, string | undefined>;
  drillHint?: string;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  unit,
  hint,
  accent,
  icon,
  to,
  search,
  drillHint,
  onClick,
}: KpiCardProps) {
  const color = ACCENT_COLOR[accent ?? "primary"];
  const interactive = !!to || !!onClick;

  const body = (
    <Card
      elevation="None"
      isHoverable={interactive}
      padding="spacing.5"
      style={{ position: "relative", height: "100%" }}
    >
      <div
        className="global-d-flex"
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--spacing-03)",
        }}
      >
        <span
          className="BodyXSmallMedium"
          style={{
            color: "var(--text-gray-secondary)",
            textTransform: "uppercase",
            letterSpacing: "0.12em",
          }}
        >
          {label}
        </span>
        {icon && <span style={{ color, opacity: 0.85 }}>{icon}</span>}
      </div>
      <div
        className="global-d-flex"
        style={{ alignItems: "baseline", gap: "var(--spacing-02)" }}
      >
        <span
          className="DisplaySmallSemibold"
          style={{ color, fontVariantNumeric: "tabular-nums" }}
        >
          {value}
        </span>
        {unit && (
          <span
            className="BodySmallRegular"
            style={{ color: "var(--text-gray-tertiary)" }}
          >
            {unit}
          </span>
        )}
      </div>
      {hint && (
        <div
          className="BodySmallRegular"
          style={{
            marginTop: "var(--spacing-02)",
            color: "var(--text-gray-secondary)",
          }}
        >
          {hint}
        </div>
      )}
      {interactive && (
        <span
          style={{
            position: "absolute",
            top: "var(--spacing-03)",
            right: "var(--spacing-03)",
            color: "var(--text-gray-tertiary)",
          }}
        >
          <ArrowUpRight size={12} />
        </span>
      )}
    </Card>
  );

  if (to) {
    return (
      <Link
        to={to as ToOptions["to"]}
        search={search as never}
        title={drillHint}
        style={{ display: "block", textDecoration: "none", color: "inherit" }}
      >
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={drillHint}
        style={{
          display: "block",
          width: "100%",
          textAlign: "left",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
        }}
      >
        {body}
      </button>
    );
  }
  return body;
}
