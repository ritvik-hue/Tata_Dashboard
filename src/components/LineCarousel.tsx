import { Link } from "@tanstack/react-router";
import { LayoutGrid, ArrowRight } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import { ProgressBar } from "@faclon-labs/design-sdk/ProgressBar";
import { Button } from "@faclon-labs/design-sdk/Button";
import { PROD_LINES, type ProdLine } from "@/data/production";
import { PLANTS, plantById } from "@/lib/mock-data";

export type LineKpiTone = "green" | "amber" | "red" | "primary" | "muted";
export interface LineKpi {
  label: string;
  value: string;
  tone?: LineKpiTone;
}
export interface LineOutput {
  now: number;
  target: number;
  label?: string;
}

const TONE_COLOR: Record<LineKpiTone, string> = {
  green: "var(--text-positive-default)",
  amber: "var(--text-warning-default)",
  red: "var(--text-error-default)",
  primary: "var(--text-brand-default)",
  muted: "var(--text-gray-primary)",
};

const STATUS_BADGE: Record<
  ProdLine["status"],
  { label: string; color: BadgeColor }
> = {
  running: { label: "Running", color: "Positive" },
  slow: { label: "Slow", color: "Notice" },
  ccp_alert: { label: "CCP Alert", color: "Negative" },
  changeover: { label: "Changeover", color: "Information" },
  down: { label: "Down", color: "Negative" },
};

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

export function LineCarousel({
  plantId,
  value,
  onChange,
  kpiFor,
  outputFor,
  showOutput = true,
  showBpr = false,
}: {
  plantId: string;
  value: string | undefined;
  onChange: (lineId: string | undefined) => void;
  kpiFor?: (line: ProdLine) => LineKpi;
  outputFor?: (line: ProdLine) => LineOutput;
  showOutput?: boolean;
  showBpr?: boolean;
}) {
  const plant = plantById(plantId);
  const lines = PROD_LINES.filter((l) => l.plant === plant?.name);
  if (lines.length === 0) return null;

  const defaultKpi = (l: ProdLine): LineKpi => ({
    label: "OEE",
    value: pct(l.oee),
    tone: l.oee >= 0.75 ? "green" : l.oee >= 0.6 ? "amber" : "red",
  });
  const getKpi = kpiFor ?? defaultKpi;

  return (
    <div
      className="global-d-flex"
      style={{
        gap: "var(--spacing-03)",
        overflowX: "auto",
        paddingBottom: "var(--spacing-02)",
      }}
    >
      <AllLinesCard
        active={!value}
        count={lines.length}
        plantName={plant?.name ?? ""}
        onClick={() => onChange(undefined)}
      />
      {lines.map((l) => (
        <LineCard
          key={l.id}
          line={l}
          kpi={getKpi(l)}
          output={outputFor?.(l)}
          selected={value === l.id}
          onClick={() => onChange(l.id)}
          showOutput={showOutput}
          showBpr={showBpr}
        />
      ))}
    </div>
  );
}

function AllLinesCard({
  active,
  count,
  plantName,
  onClick,
}: {
  active: boolean;
  count: number;
  plantName: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        minWidth: 180,
        flexShrink: 0,
        cursor: "pointer",
      }}
    >
      <Card
        elevation={active ? "MidRaised" : "LowRaised"}
        isSelected={active}
        isHoverable
        padding="spacing.5"
      >
        <div
          className="global-d-flex"
          style={{ justifyContent: "space-between", gap: "var(--spacing-03)" }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              className="BodyXSmallMedium"
              style={{
                color: "var(--text-gray-tertiary)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              {plantName}
            </div>
            <div className="BodyLargeSemibold" style={{ lineHeight: 1.2 }}>
              All Lines
            </div>
            <div
              className="BodyXSmallRegular"
              style={{
                color: "var(--text-gray-tertiary)",
                marginTop: 2,
              }}
            >
              whole plant view
            </div>
          </div>
          <LayoutGrid
            size={16}
            style={{ color: "var(--text-gray-tertiary)", flexShrink: 0 }}
          />
        </div>
        <div style={{ marginTop: "var(--spacing-04)" }}>
          <div
            className="DisplaySmallSemibold"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {count}
          </div>
          <div
            className="BodyXSmallMedium"
            style={{
              color: "var(--text-gray-tertiary)",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
            }}
          >
            Lines
          </div>
        </div>
      </Card>
    </div>
  );
}

function LineCard({
  line,
  kpi,
  output,
  selected,
  onClick,
  showOutput = true,
  showBpr = false,
}: {
  line: ProdLine;
  kpi: LineKpi;
  output?: LineOutput;
  selected: boolean;
  onClick: () => void;
  showOutput?: boolean;
  showBpr?: boolean;
}) {
  const status = STATUS_BADGE[line.status];
  const realPlantId = PLANTS.find((p) => p.name === line.plant)?.id;
  const outNow = output?.now ?? line.outputNow;
  const outTarget = output?.target ?? line.outputTarget;
  const outLabel = output?.label ?? "Output";
  const attain = outTarget > 0 ? Math.min(1, outNow / outTarget) : 0;
  const attainPct = Math.round(attain * 100);

  return (
    <div
      onClick={onClick}
      style={{ minWidth: 220, flexShrink: 0, cursor: "pointer" }}
    >
      <Card
        elevation={selected ? "MidRaised" : "LowRaised"}
        isSelected={selected}
        isHoverable
        padding="spacing.5"
      >
        <div
          className="global-d-flex"
          style={{ justifyContent: "space-between", gap: "var(--spacing-03)" }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              className="BodyXSmallMedium"
              style={{
                color: "var(--text-gray-tertiary)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              {line.plant}
            </div>
            <div className="BodyLargeSemibold" style={{ lineHeight: 1.2 }}>
              {line.name}
            </div>
            <div
              className="BodyXSmallRegular"
              style={{
                color: "var(--text-gray-tertiary)",
                marginTop: 2,
              }}
            >
              {line.product}
            </div>
          </div>
          <Badge
            color={status.color}
            emphasis="Subtle"
            size="Small"
            label={status.label}
          />
        </div>
        <div style={{ marginTop: "var(--spacing-04)" }}>
          <div
            className="DisplaySmallSemibold"
            style={{
              color: TONE_COLOR[kpi.tone ?? "primary"],
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}
          >
            {kpi.value}
          </div>
          <div
            className="BodyXSmallMedium"
            style={{
              color: "var(--text-gray-tertiary)",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              marginTop: "var(--spacing-02)",
            }}
          >
            {kpi.label}
          </div>
        </div>
        {showOutput && (
          <div style={{ marginTop: "var(--spacing-04)" }}>
            <div
              className="global-d-flex"
              style={{
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <span
                className="BodyXSmallMedium"
                style={{
                  color: "var(--text-gray-tertiary)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                {outLabel}
              </span>
              <span
                className="BodyXSmallRegular"
                style={{
                  color: "var(--text-gray-secondary)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {outNow.toLocaleString()} / {outTarget.toLocaleString()}
              </span>
            </div>
            <div style={{ marginTop: "var(--spacing-02)" }}>
              <ProgressBar value={attainPct} />
            </div>
          </div>
        )}
        {showBpr && realPlantId && (
          <div style={{ marginTop: "var(--spacing-04)" }}>
            <Link
              to="/bpr"
              search={{ plant: realPlantId, line: line.id } as never}
              onClick={(e) => e.stopPropagation()}
              style={{ textDecoration: "none" }}
            >
              <Button
                variant="Secondary"
                color="Neutral"
                size="XSmall"
                label="BPR Timeline"
                trailingIcon={<ArrowRight size={12} />}
              />
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
