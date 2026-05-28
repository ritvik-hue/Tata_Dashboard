import { Card } from "@faclon-labs/design-sdk/Card";
import { CardHeader } from "@faclon-labs/design-sdk/CardHeader";
import { CardBody } from "@faclon-labs/design-sdk/CardBody";
import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import { Sparkles } from "lucide-react";
import { lineById, machineById, plantById } from "@/lib/mock-data";

export type RecKind = "rejection" | "downtime" | "planning";
export type RecPriority = "urgent" | "high" | "med" | "low";

const PRIORITY_BADGE: Record<RecPriority, BadgeColor> = {
  urgent: "Negative",
  high: "Negative",
  med: "Notice",
  low: "Positive",
};

interface Recommendation {
  priority: RecPriority;
  category: string;
  title: string;
  body: string;
  impact?: string;
  unit?: string;
}

export function AIRecommendations({
  kind,
  plantId,
  lineId,
  machineId,
}: {
  kind: RecKind;
  plantId?: string;
  lineId?: string;
  machineId?: string;
}) {
  if (!lineId && !machineId) return null;

  const recs = buildRecs(kind, plantId, lineId, machineId);
  if (recs.length === 0) return null;

  const scopeLabel = (() => {
    if (machineId) {
      const m = machineById(machineId);
      const l = m ? lineById(m.lineId) : undefined;
      return `${m?.name ?? "Machine"} · ${l?.name ?? ""}`;
    }
    if (lineId) {
      const l = lineById(lineId);
      return l?.name ?? "Line";
    }
    return "";
  })();

  return (
    <Card elevation="None" padding="spacing.0">
      <CardHeader>
        <div
          className="global-d-flex"
          style={{
            padding: "var(--spacing-04) var(--spacing-05)",
            alignItems: "center",
            gap: "var(--spacing-02)",
            color: "var(--text-brand-default)",
          }}
        >
          <Sparkles size={16} />
          <span className="BodyMediumSemibold">
            AI Recommendations · {scopeLabel}
          </span>
        </div>
      </CardHeader>
      <CardBody>
        <div
          className="global-d-flex global-flex-col"
          style={{
            gap: "var(--spacing-03)",
            padding:
              "var(--spacing-03) var(--spacing-05) var(--spacing-05) var(--spacing-05)",
          }}
        >
          {recs.map((r, i) => (
            <div
              key={i}
              className="global-d-flex"
              style={{
                alignItems: "flex-start",
                gap: "var(--spacing-03)",
                padding: "var(--spacing-03) var(--spacing-04)",
                border: "var(--fds-border-subtle)",
                borderRadius: "var(--global-border-radius-medium)",
                background: "var(--background-surface-intense)",
              }}
            >
              <Badge
                color={PRIORITY_BADGE[r.priority]}
                emphasis="Subtle"
                size="Small"
                label={r.priority}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="BodySmallSemibold" style={{ lineHeight: 1.3 }}>
                  {r.title}
                </div>
                <div
                  className="BodyXSmallRegular"
                  style={{
                    marginTop: 2,
                    color: "var(--text-gray-tertiary)",
                  }}
                >
                  {r.body}
                </div>
              </div>
              <Badge
                color="Neutral"
                emphasis="Subtle"
                size="Small"
                label={r.category}
              />
              {r.impact && (
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    className="BodyMediumSemibold"
                    style={{
                      color: "var(--text-positive-default)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {r.impact}
                  </div>
                  <div
                    className="BodyXSmallRegular"
                    style={{
                      color: "var(--text-gray-tertiary)",
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                    }}
                  >
                    {r.unit ?? ""}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

function buildRecs(
  kind: RecKind,
  plantId?: string,
  lineId?: string,
  machineId?: string,
): Recommendation[] {
  const m = machineId ? machineById(machineId) : undefined;
  const l = lineId
    ? lineById(lineId)
    : m
      ? lineById(m.lineId)
      : undefined;
  const p = plantId
    ? plantById(plantId)
    : l
      ? plantById(l.plantId)
      : undefined;

  const product = (l?.product ?? p?.name ?? "").toLowerCase();
  const isSoap = product.includes("soap");
  const isCookies = product.includes("cookie");
  const isBev = product.includes("beverage");
  const isJuice = product.includes("juice");

  if (kind === "rejection") {
    if (machineId && m) {
      const name = m.name.toLowerCase();
      if (name.includes("weigher"))
        return [
          {
            priority: "high",
            category: "Calibration",
            title: "Recalibrate load cell — drift detected",
            body: `${m.name} reject rate trended +0.4% over last 4 batches. Run zero + span check.`,
            impact: "−15",
            unit: "units/batch",
          },
          {
            priority: "med",
            category: "Process",
            title: "Tighten upstream fill nozzle pulse",
            body: "Underweight rate cluster suggests upstream filler speed drift, not weigher fault.",
            impact: "−8",
            unit: "units/batch",
          },
          {
            priority: "low",
            category: "Maintenance",
            title: "Schedule conveyor belt inspection",
            body: "Belt slip suspected from cycle time variance.",
          },
        ];
      if (name.includes("oven") || name.includes("bake"))
        return [
          {
            priority: "urgent",
            category: "Process",
            title: "Drop Zone-1 setpoint by 4°C",
            body: `${m.name} over-bake rejections in last 2 batches. Belt speed unchanged.`,
            impact: "−24",
            unit: "units/batch",
          },
          {
            priority: "high",
            category: "Maintenance",
            title: "Inspect burner #2 — fluctuation",
            body: "Outlet temp variance widened past control limits.",
          },
        ];
      return [
        {
          priority: "med",
          category: "Process",
          title: `Review last 24h of ${m.name} reject log`,
          body: "Pattern detection shows 2 spikes correlating with shift handover.",
        },
        {
          priority: "low",
          category: "Operator",
          title: "Refresher SOP for this machine",
          body: "3 different operators in last 7 days — verify all are current.",
        },
      ];
    }
    return [
      {
        priority: "high",
        category: "Process",
        title: "Review CIP cycle frequency",
        body: `${l?.name ?? "Line"} reject rate worsens after 3rd batch on same CIP.`,
      },
      {
        priority: "med",
        category: "Operator",
        title: "Pre-batch checklist refresh",
        body: "Two newer operators on this line.",
      },
      {
        priority: "low",
        category: "Supplier",
        title: isCookies
          ? "Flag flour lot 482"
          : isBev
            ? "Flag CO₂ cylinder vendor"
            : isSoap
              ? "Flag NaOH supplier batch"
              : "Audit raw-material COAs",
        body: "Cluster of similar defects across multiple machines points to upstream input.",
      },
    ];
  }

  if (kind === "downtime") {
    if (machineId && m)
      return [
        {
          priority: "urgent",
          category: "Predictive",
          title: `${m.name} — vibration trend elevated`,
          body: "RMS +18% over 7-day baseline. Schedule bearing inspection within 48h.",
          impact: "Avoids ~90",
          unit: "min/wk DT",
        },
        {
          priority: "high",
          category: "Preventive",
          title: "PM overdue by 6 days",
          body: "Lube cycle missed during last weekend shutdown.",
        },
      ];
    return [
      {
        priority: "high",
        category: "Pattern",
        title: "Changeover dwell — 22% above target",
        body: `${l?.name ?? "Line"} changeover avg 38 min vs 30 min standard.`,
        impact: "8",
        unit: "min/changeover",
      },
      {
        priority: "med",
        category: "Material",
        title: "Tighten material staging cadence",
        body: "Film starvation events clustered Tue/Thu.",
      },
    ];
  }

  if (lineId && l) {
    return [
      {
        priority: "high",
        category: "Scheduling",
        title: "Bundle similar SKUs to cut changeovers",
        body: `${l.name} has 4 changeovers planned this week. Re-sequencing 2 batches saves ~24 min.`,
        impact: "24",
        unit: "min/wk",
      },
      {
        priority: "med",
        category: "Capacity",
        title: "Push lower-priority batch to Shift C",
        body: "Shift A is over-allocated by 1.2h. Shift C has slack.",
      },
      {
        priority: "low",
        category: "Supplier",
        title: isJuice
          ? "Confirm pulp delivery for Wed"
          : isBev
            ? "Confirm CO₂ delivery for Thu"
            : "Confirm raw material arrival",
        body: "Forecast suggests stockout risk before next planned batch.",
      },
    ];
  }
  return [];
}
