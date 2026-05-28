import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { CardHeader } from "@faclon-labs/design-sdk/CardHeader";
import { CardBody } from "@faclon-labs/design-sdk/CardBody";

type Direction = "up" | "down" | "flat";

export interface PlantRankingRow {
  plantId: string;
  name: string;
  location?: string;
  value: number;
  formatted: string;
  meta?: string;
  trend: number[];
}

export interface PlantRankingProps {
  title: string;
  hint?: string;
  rows: PlantRankingRow[];
  lowerIsBetter?: boolean;
  onPick?: (plantId: string) => void;
}

export function PlantRanking({
  title,
  hint,
  rows,
  lowerIsBetter = false,
  onPick,
}: PlantRankingProps) {
  const sorted = [...rows].sort((a, b) =>
    lowerIsBetter ? a.value - b.value : b.value - a.value,
  );
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  return (
    <Card elevation="None" padding="spacing.0">
      <CardHeader>
        <div
          className="global-d-flex"
          style={{
            padding: "var(--spacing-04) var(--spacing-05)",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--spacing-03)",
            width: "100%",
          }}
        >
          <span className="BodyMediumSemibold">{title}</span>
          {hint && (
            <span
              className="BodyXSmallRegular"
              style={{
                color: "var(--text-gray-tertiary)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              {hint}
            </span>
          )}
        </div>
      </CardHeader>
      <CardBody>
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {sorted.map((r, i) => {
            const isBest = r.plantId === best.plantId;
            const isWorst = r.plantId === worst.plantId;
            const direction = trendDirection(r.trend);
            const accent: "good" | "bad" | "neutral" = isBest
              ? "good"
              : isWorst
                ? "bad"
                : "neutral";
            const valueColor =
              accent === "good"
                ? "var(--text-positive-default)"
                : accent === "bad"
                  ? "var(--text-error-default)"
                  : "var(--text-gray-primary)";
            return (
              <li
                key={r.plantId}
                style={{
                  borderTop:
                    i === 0 ? undefined : "var(--fds-border-subtle)",
                }}
              >
                <button
                  onClick={() => onPick?.(r.plantId)}
                  className="global-d-flex"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "transparent",
                    border: 0,
                    padding: "var(--spacing-03) var(--spacing-05)",
                    alignItems: "center",
                    gap: "var(--spacing-03)",
                    cursor: "pointer",
                  }}
                >
                  <Arrow accent={accent} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="BodySmallSemibold" style={{ lineHeight: 1.2 }}>
                      {r.name}
                    </div>
                    {r.location && (
                      <div
                        className="BodyXSmallRegular"
                        style={{
                          color: "var(--text-gray-tertiary)",
                          marginTop: 2,
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                        }}
                      >
                        {r.location}
                        {r.meta && <span> · {r.meta}</span>}
                      </div>
                    )}
                  </div>
                  <Sparkline
                    values={r.trend}
                    direction={direction}
                    accent={accent}
                  />
                  <div
                    className="BodyMediumSemibold"
                    style={{
                      color: valueColor,
                      textAlign: "right",
                      minWidth: "3.5rem",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {r.formatted}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}

function Arrow({ accent }: { accent: "good" | "bad" | "neutral" }) {
  const Icon =
    accent === "good"
      ? ArrowUpRight
      : accent === "bad"
        ? ArrowDownRight
        : Minus;
  const color =
    accent === "good"
      ? "var(--text-positive-default)"
      : accent === "bad"
        ? "var(--text-error-default)"
        : "var(--text-gray-tertiary)";
  return <Icon size={14} style={{ color, flexShrink: 0 }} />;
}

function trendDirection(values: number[]): Direction {
  if (values.length < 2) return "flat";
  const head = values.slice(0, Math.max(1, Math.floor(values.length / 3)));
  const tail = values.slice(-Math.max(1, Math.floor(values.length / 3)));
  const avg = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const delta = avg(tail) - avg(head);
  const pct = Math.abs(delta) / Math.max(1e-6, Math.abs(avg(head)));
  if (pct < 0.02) return "flat";
  return delta > 0 ? "up" : "down";
}

function Sparkline({
  values,
  direction,
  accent,
}: {
  values: number[];
  direction: Direction;
  accent: "good" | "bad" | "neutral";
}) {
  const color =
    accent === "good"
      ? "var(--text-positive-default)"
      : accent === "bad"
        ? "var(--text-error-default)"
        : direction === "up"
          ? "var(--text-positive-default)"
          : direction === "down"
            ? "var(--text-error-default)"
            : "var(--text-gray-tertiary)";

  if (values.length < 2) {
    return <div style={{ width: 64, height: 24 }} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 64;
  const h = 24;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}
