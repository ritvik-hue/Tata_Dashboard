import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo, type ReactNode } from "react";
import { Shield, ShieldCheck, IndianRupee, TrendingUp, Leaf } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import { ColumnChart } from "@faclon-labs/design-sdk/ColumnChart";
import { AreaChart } from "@faclon-labs/design-sdk/AreaChart";

import {
  PLANTS,
  LINES,
  MACHINES,
  PLAN,
  oeeByPlant,
  plantById,
  plantTrend,
  SAFETY_BY_PLANT,
  QUALITY_BY_PLANT,
  COST_BY_PLANT,
  SUSTAINABILITY_BY_PLANT,
} from "@/lib/mock-data";
import { PROD_LINES } from "@/data/production";
import { useShift } from "@/lib/shift";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/cxo")({
  head: () => ({ meta: [{ title: "CXO Operations — FMCG MES" }] }),
  component: CXODashboard,
});

type Status = "green" | "amber" | "red";
type Severity = "good" | "warn" | "bad";

const STATUS_TEXT: Record<Status, string> = {
  green: "var(--text-positive-default)",
  amber: "var(--text-warning-default)",
  red: "var(--text-error-default)",
};

const STATUS_BG: Record<Status, string> = {
  green: "var(--background-positive-default)",
  amber: "var(--background-warning-default)",
  red: "var(--background-error-default)",
};

const STATUS_BADGE: Record<Status, BadgeColor> = {
  green: "Positive",
  amber: "Notice",
  red: "Negative",
};

const SEVERITY_COLOR: Record<Severity, string> = {
  good: "var(--text-positive-default)",
  warn: "var(--text-warning-default)",
  bad: "var(--text-error-default)",
};

const PLANT_CODE: Record<string, string> = {
  P1: "MUM",
  P2: "IND",
  P3: "NSK",
  P4: "PUN",
  P5: "BLR",
};
const CODE_TO_PID: Record<string, string> = Object.fromEntries(
  Object.entries(PLANT_CODE).map(([pid, code]) => [code, pid]),
);

type PillarId = "safety" | "quality" | "cost" | "productivity" | "sustainability";

interface PlantValue {
  code: string;
  value: number;
  status: Status;
}
interface SubChip {
  label: string;
  value: string;
}
interface TrendPoint {
  label: string;
  value: number;
  status: Status;
}
interface Pillar {
  id: PillarId;
  name: string;
  icon: ReactNode;
  heroValue: string;
  heroUnit: string;
  heroLabel: string;
  heroDelta: string;
  heroSeverity?: Severity;
  badgeCount: number;
  badgeLabel: string;
  badgeStatus: Status;
  plants: PlantValue[];
  chartTitle: string;
  chartYFormat?: (v: number) => string;
  subChips: SubChip[];
  trend7d: TrendPoint[];
  insightText: ReactNode;
  insightSeverity: Severity;
}

const statusFor = (
  thresholds: { red: (v: number) => boolean; amber: (v: number) => boolean },
  v: number,
): Status =>
  thresholds.red(v) ? "red" : thresholds.amber(v) ? "amber" : "green";

const worstStatus = (rows: { status: Status }[]): Status =>
  rows.some((r) => r.status === "red")
    ? "red"
    : rows.some((r) => r.status === "amber")
      ? "amber"
      : "green";

const countByStatus = (rows: { status: Status }[], ...wanted: Status[]) =>
  rows.filter((r) => wanted.includes(r.status)).length;

function buildPillars(factor: number): Pillar[] {
  const codes = PLANTS.map((p) => PLANT_CODE[p.id]);
  const invFactor = factor === 0 ? 1 : 1 / factor;

  const safetyV: Record<string, number> = {};
  PLANTS.forEach((p) => {
    const base = SAFETY_BY_PLANT[p.id]?.incidents30d ?? 0;
    safetyV[PLANT_CODE[p.id]] = Math.round(base * invFactor);
  });
  const safetyPlants: PlantValue[] = codes.map((c) => ({
    code: c,
    value: safetyV[c],
    status: statusFor({ red: (v) => v > 5, amber: (v) => v > 2 }, safetyV[c]),
  }));
  const groupIncidents = safetyPlants.reduce((s, p) => s + p.value, 0);

  const qualityV: Record<string, number> = {
    MUM: 96.8,
    IND: 96.5,
    NSK: 95.1,
    PUN: 93.4,
    BLR: 97.2,
  };
  const qualityPlants: PlantValue[] = codes.map((c) => {
    const v = +(qualityV[c] * factor).toFixed(1);
    return {
      code: c,
      value: v,
      status: statusFor({ red: (vv) => vv < 95, amber: (vv) => vv < 97 }, v),
    };
  });
  const groupFPY = +(
    qualityPlants.reduce((s, p) => s + p.value, 0) / qualityPlants.length
  ).toFixed(1);

  const costV: Record<string, number> = {
    MUM: -0.8,
    IND: 1.6,
    NSK: 2.4,
    PUN: 6.2,
    BLR: -1.2,
  };
  const costPlants: PlantValue[] = codes.map((c) => {
    const v = +(costV[c] * invFactor).toFixed(1);
    return {
      code: c,
      value: v,
      status: statusFor({ red: (vv) => vv > 5, amber: (vv) => vv > 1 }, v),
    };
  });
  const groupCost = +(
    costPlants.reduce((s, p) => s + p.value, 0) / costPlants.length
  ).toFixed(1);

  const oeePct: Record<string, number> = {};
  PLANTS.forEach((p) => {
    oeePct[PLANT_CODE[p.id]] = +(oeeByPlant(p.id).oee * 100 * factor).toFixed(1);
  });
  const productivityPlants: PlantValue[] = codes.map((c) => ({
    code: c,
    value: oeePct[c],
    status: statusFor({ red: (v) => v < 70, amber: (v) => v < 75 }, oeePct[c]),
  }));
  const groupOEE = +(
    productivityPlants.reduce((s, p) => s + p.value, 0) /
    productivityPlants.length
  ).toFixed(1);

  const sustPlants: PlantValue[] = codes.map((c) => {
    const pid = CODE_TO_PID[c];
    const v = +(
      (SUSTAINABILITY_BY_PLANT[pid]?.carbon ?? 0) * invFactor
    ).toFixed(2);
    return {
      code: c,
      value: v,
      status: statusFor({ red: (vv) => vv > 2.2, amber: (vv) => vv > 1.9 }, v),
    };
  });
  const groupSust = +(
    sustPlants.reduce((s, p) => s + p.value, 0) / sustPlants.length
  ).toFixed(2);

  const sfSum = (k: "openCAPA" | "overdueCAPA" | "nearMiss") =>
    PLANTS.reduce((s, p) => s + (SAFETY_BY_PLANT[p.id]?.[k] ?? 0), 0);
  const sfAvgPPE = Math.round(
    PLANTS.reduce((s, p) => s + (SAFETY_BY_PLANT[p.id]?.ppe ?? 0), 0) /
      PLANTS.length,
  );

  const qAvg = (k: "rejectRate" | "labPass") =>
    +(
      PLANTS.reduce((s, p) => s + (QUALITY_BY_PLANT[p.id]?.[k] ?? 0), 0) /
      PLANTS.length
    ).toFixed(1);
  const qSum = (k: "holds" | "complaints") =>
    PLANTS.reduce((s, p) => s + (QUALITY_BY_PLANT[p.id]?.[k] ?? 0), 0);

  const cAvg = (k: "materialVar" | "energyVar" | "laborVar") =>
    +(
      PLANTS.reduce((s, p) => s + (COST_BY_PLANT[p.id]?.[k] ?? 0), 0) /
      PLANTS.length
    ).toFixed(1);
  const cOT = PLANTS.reduce(
    (s, p) => s + (COST_BY_PLANT[p.id]?.otHours ?? 0),
    0,
  );

  const linesOnline = LINES.length;
  const machinesOnline = MACHINES.filter((m) => m.status !== "down").length;
  const planTotal = PLAN.filter(
    (pl) => pl.status === "active" || pl.status === "completed",
  );
  const planTarget = planTotal.reduce((s, pl) => s + pl.targetQty, 0);
  const planActual = Math.round(
    planTotal.reduce((s, pl) => s + pl.actualQty, 0) * factor,
  );
  const planAttain = planTarget
    ? Math.round((planActual / planTarget) * 100)
    : 0;
  const changeovers = PLAN.length;

  const sAvg = (k: "energy" | "water" | "wasteDiv" | "renewable") => {
    const weights = PLANTS.map(
      (p) =>
        PROD_LINES.filter((l) => l.plant === plantById(p.id)?.name).reduce(
          (s, l) => s + l.outputNow,
          0,
        ) || 1,
    );
    const tw = weights.reduce((s, w) => s + w, 0) || 1;
    const v =
      PLANTS.reduce(
        (s, p, i) =>
          s + (SUSTAINABILITY_BY_PLANT[p.id]?.[k] ?? 0) * weights[i],
        0,
      ) / tw;
    return +v.toFixed(2);
  };
  const sRenewable = Math.round(sAvg("renewable"));

  const sign = (v: number) => `${v > 0 ? "+" : ""}${v}`;

  const groupTrend7 = (
    baseline: Record<string, number>,
    thresholds: { red: (v: number) => boolean; amber: (v: number) => boolean },
    opts: {
      aggregate?: "avg" | "sum";
      variance?: number;
      seed?: number;
      decimals?: number;
    } = {},
  ): TrendPoint[] =>
    plantTrend(baseline, {
      days: 7,
      aggregate: opts.aggregate ?? "avg",
      variance: opts.variance ?? 0.06,
      seed: opts.seed ?? 1,
      decimals: opts.decimals ?? 1,
    }).map((p) => ({
      label: p.label,
      value: p.group,
      status: statusFor(thresholds, p.group),
    }));

  const safetyBaseline: Record<string, number> = {};
  PLANTS.forEach((p) => {
    safetyBaseline[p.id] = SAFETY_BY_PLANT[p.id]?.incidents30d ?? 0;
  });
  const safetyTrend7 = groupTrend7(
    safetyBaseline,
    { red: (v) => v > 10, amber: (v) => v > 5 },
    { aggregate: "sum", variance: 0.4, seed: 41, decimals: 1 },
  );

  const qualityBaseline: Record<string, number> = {};
  PLANTS.forEach((p) => {
    qualityBaseline[p.id] = QUALITY_BY_PLANT[p.id]?.fpy ?? 0;
  });
  const qualityTrend7 = groupTrend7(
    qualityBaseline,
    { red: (v) => v < 95, amber: (v) => v < 97 },
    { aggregate: "avg", variance: 0.03, seed: 23, decimals: 2 },
  );

  const costBaseline: Record<string, number> = {};
  PLANTS.forEach((p) => {
    costBaseline[p.id] = COST_BY_PLANT[p.id]?.budgetVar ?? 0;
  });
  const costTrend7 = groupTrend7(
    costBaseline,
    { red: (v) => v > 5, amber: (v) => v > 1 },
    { aggregate: "avg", variance: 0.3, seed: 31, decimals: 2 },
  );

  const productivityBaseline: Record<string, number> = {};
  PLANTS.forEach((p) => {
    productivityBaseline[p.id] = oeeByPlant(p.id).oee * 100;
  });
  const productivityTrend7 = groupTrend7(
    productivityBaseline,
    { red: (v) => v < 70, amber: (v) => v < 75 },
    { aggregate: "avg", variance: 0.06, seed: 11, decimals: 1 },
  );

  const sustBaseline: Record<string, number> = {};
  PLANTS.forEach((p) => {
    sustBaseline[p.id] = SUSTAINABILITY_BY_PLANT[p.id]?.carbon ?? 0;
  });
  const sustTrend7 = groupTrend7(
    sustBaseline,
    { red: (v) => v > 2.2, amber: (v) => v > 1.9 },
    { aggregate: "avg", variance: 0.06, seed: 67, decimals: 3 },
  );

  return [
    {
      id: "safety",
      name: "Safety",
      icon: <Shield size={14} />,
      heroValue: String(groupIncidents),
      heroUnit: "incidents",
      heroLabel: "Group incidents · last 30 days",
      heroDelta: "↑ 3 vs prior 30 days",
      heroSeverity:
        groupIncidents > 10 ? "bad" : groupIncidents > 5 ? "warn" : "good",
      badgeCount: countByStatus(safetyPlants, "red"),
      badgeLabel: "at risk",
      badgeStatus: worstStatus(safetyPlants),
      plants: safetyPlants,
      chartTitle: "Incidents · 30d · by plant",
      subChips: [
        { label: "Open CAPA", value: String(sfSum("openCAPA")) },
        { label: "Overdue", value: String(sfSum("overdueCAPA")) },
        { label: "Near-miss · 30d", value: String(sfSum("nearMiss")) },
        { label: "PPE compliance", value: `${sfAvgPPE}%` },
      ],
      trend7d: safetyTrend7,
      insightText: (
        <>
          <b>Pune</b> · {safetyV.PUN} incidents · CAPA overdue from March
        </>
      ),
      insightSeverity: "bad",
    },
    {
      id: "quality",
      name: "Quality",
      icon: <ShieldCheck size={14} />,
      heroValue: groupFPY.toFixed(1),
      heroUnit: "%",
      heroLabel: "Group first-pass yield",
      heroDelta: "↓ 0.4% vs last month · target 97%",
      heroSeverity: "warn",
      badgeCount: countByStatus(qualityPlants, "red", "amber"),
      badgeLabel: "below",
      badgeStatus: worstStatus(qualityPlants),
      plants: qualityPlants,
      chartTitle: "First-pass yield · by plant",
      chartYFormat: (v) => `${v}%`,
      subChips: [
        { label: "Reject rate", value: `${qAvg("rejectRate")}%` },
        { label: "QA holds", value: String(qSum("holds")) },
        { label: "Complaints · 30d", value: String(qSum("complaints")) },
        { label: "Lab pass · 1st try", value: `${qAvg("labPass")}%` },
      ],
      trend7d: qualityTrend7,
      insightText: (
        <>
          <b>Pune</b> · FPY 93.4% · masala packer dragging group yield
        </>
      ),
      insightSeverity: "warn",
    },
    {
      id: "cost",
      name: "Cost",
      icon: <IndianRupee size={14} />,
      heroValue: `${groupCost > 0 ? "+" : ""}${groupCost.toFixed(1)}`,
      heroUnit: "%",
      heroLabel: "Group budget variance MTD",
      heroDelta: "↑ 1.1% worsening vs last month",
      heroSeverity: "bad",
      badgeCount: countByStatus(costPlants, "red"),
      badgeLabel: "over",
      badgeStatus: worstStatus(costPlants),
      plants: costPlants,
      chartTitle: "Budget variance · by plant",
      chartYFormat: (v) => `${v > 0 ? "+" : ""}${v}%`,
      subChips: [
        { label: "Material var", value: `${sign(cAvg("materialVar"))}%` },
        { label: "Energy var", value: `${sign(cAvg("energyVar"))}%` },
        { label: "Labor var", value: `${sign(cAvg("laborVar"))}%` },
        { label: "Overtime hrs", value: cOT.toLocaleString() },
      ],
      trend7d: costTrend7,
      insightText: (
        <>
          <b>Pune</b> · +6.2% · raw material price + yield drop hit
        </>
      ),
      insightSeverity: "bad",
    },
    {
      id: "productivity",
      name: "Productivity",
      icon: <TrendingUp size={14} />,
      heroValue: String(groupOEE),
      heroUnit: "%",
      heroLabel: "Group OEE · target 75%",
      heroDelta: "↑ 1.2% vs last month",
      heroSeverity:
        groupOEE >= 75 ? "good" : groupOEE >= 70 ? "warn" : "bad",
      badgeCount: countByStatus(productivityPlants, "red", "amber"),
      badgeLabel: "below",
      badgeStatus: worstStatus(productivityPlants),
      plants: productivityPlants,
      chartTitle: "OEE · by plant",
      chartYFormat: (v) => `${v}%`,
      subChips: [
        { label: "Plan attainment", value: `${planAttain}%` },
        { label: "Output MTD", value: planActual.toLocaleString() },
        { label: "Batches", value: String(changeovers) },
        { label: "Machines up", value: `${machinesOnline}/${MACHINES.length}` },
      ],
      trend7d: productivityTrend7,
      insightText: (
        <>
          <b>Pune</b> · OEE 60% · sachet packer down · PM due now ·{" "}
          {linesOnline} lines
        </>
      ),
      insightSeverity: "warn",
    },
    {
      id: "sustainability",
      name: "Sustainability",
      icon: <Leaf size={14} />,
      heroValue: groupSust.toFixed(2),
      heroUnit: "tCO₂e/t",
      heroLabel: "Group carbon intensity",
      heroDelta: "↓ 8% YoY · -30% target by 2030",
      badgeCount: countByStatus(sustPlants, "red", "amber"),
      badgeLabel: "off track",
      badgeStatus: worstStatus(sustPlants),
      plants: sustPlants,
      chartTitle: "Carbon intensity · by plant",
      chartYFormat: (v) => v.toFixed(2),
      subChips: [
        { label: "Energy / kg", value: `${sAvg("energy")} kWh` },
        { label: "Water / L", value: `${sAvg("water")} L` },
        { label: "Waste diverted", value: `${sAvg("wasteDiv")}%` },
        { label: "Renewable share", value: `${sAvg("renewable")}%` },
      ],
      trend7d: sustTrend7,
      insightText: (
        <>
          <b>Group</b> · renewable {sRenewable}% · pace below 50% target 2027
        </>
      ),
      insightSeverity: "warn",
    },
  ];
}

type DrillHandler = (plantCode?: string) => void;

function CXODashboard() {
  const loading = useInitialLoad(300);
  const { factor } = useShift();
  const pillars = useMemo(() => buildPillars(factor), [factor]);
  const navigate = useNavigate();

  const drillTo = useCallback(
    (pillarId: PillarId, plantCode?: string) => {
      const plantId = plantCode ? CODE_TO_PID[plantCode] : undefined;
      const search = (plantId ? { plant: plantId } : {}) as never;
      switch (pillarId) {
        case "safety":
          navigate({ to: "/safety", search });
          break;
        case "quality":
          navigate({ to: "/quality", search });
          break;
        case "cost":
          navigate({ to: "/cost", search });
          break;
        case "productivity":
          navigate({ to: "/production", search });
          break;
        case "sustainability":
          navigate({ to: "/sustainability", search });
          break;
      }
    },
    [navigate],
  );

  if (loading) return <PageSkeleton />;

  const month = new Date().toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="global-d-flex global-flex-col"
      style={{
        gap: "var(--spacing-04)",
        padding: "var(--spacing-05)",
        minHeight: "100%",
      }}
    >
      <div
        className="global-d-flex"
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "var(--spacing-03)",
          flexWrap: "wrap",
        }}
      >
        <StatusLegend />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "var(--spacing-04)",
        }}
      >
        {pillars.map((p) => (
          <PillarColumn
            key={p.id}
            pillar={p}
            onDrill={(code) => drillTo(p.id, code)}
          />
        ))}
      </div>
    </div>
  );
}

function StatusLegend() {
  const items: { color: string; label: string }[] = [
    { color: "var(--background-positive-default)", label: "On target" },
    { color: "var(--background-warning-default)", label: "Watch" },
    { color: "var(--background-error-default)", label: "Breach" },
  ];
  return (
    <div
      style={{ marginLeft: "auto" }}
      className="global-d-flex"
    >
      <div
        className="global-d-flex"
        style={{
          alignItems: "center",
          gap: "var(--spacing-04)",
          color: "var(--text-gray-tertiary)",
        }}
      >
        {items.map((it) => (
          <span
            key={it.label}
            className="global-d-flex BodyXSmallRegular"
            style={{ alignItems: "center", gap: "var(--spacing-02)" }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: it.color,
              }}
            />
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function PillarColumn({
  pillar,
  onDrill,
}: {
  pillar: Pillar;
  onDrill: DrillHandler;
}) {
  return (
    <Card elevation="None" padding="spacing.4">
      <div
        className="global-d-flex global-flex-col"
        style={{ gap: "var(--spacing-03)" }}
      >
        <PillarHead p={pillar} onDrill={onDrill} />
        <PillarHero p={pillar} onDrill={onDrill} />
        <PillarSparkline p={pillar} />
        <PillarChart p={pillar} onDrill={onDrill} />
        <PillarSubChips chips={pillar.subChips} />
        <PillarInsight p={pillar} />
      </div>
    </Card>
  );
}

function PillarHead({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  return (
    <div
      className="global-d-flex"
      style={{
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--spacing-02)",
      }}
    >
      <button
        onClick={() => onDrill()}
        className="global-d-flex BodyMediumSemibold"
        style={{
          alignItems: "center",
          gap: "var(--spacing-02)",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
          color: "var(--text-gray-primary)",
        }}
        title={`Open ${p.name} dashboard`}
      >
        <span style={{ color: "var(--text-gray-tertiary)" }}>{p.icon}</span>
        {p.name}
      </button>
      <button
        onClick={() => onDrill()}
        style={{
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
        }}
        title={`${p.badgeCount} ${p.badgeLabel}`}
      >
        <Badge
          color={STATUS_BADGE[p.badgeStatus]}
          emphasis="Subtle"
          size="Small"
          label={`${p.badgeCount} ${p.badgeLabel}`}
        />
      </button>
    </div>
  );
}

function PillarHero({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  const color = p.heroSeverity
    ? SEVERITY_COLOR[p.heroSeverity]
    : "var(--text-gray-primary)";
  return (
    <button
      onClick={() => onDrill()}
      style={{
        textAlign: "left",
        background: "transparent",
        border: 0,
        padding: 0,
        cursor: "pointer",
      }}
    >
      <div
        className="global-d-flex"
        style={{
          alignItems: "baseline",
          gap: "var(--spacing-02)",
          flexWrap: "wrap",
        }}
      >
        <span
          className="DisplaySmallSemibold"
          style={{ color, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}
        >
          {p.heroValue}
        </span>
        <span
          className="BodySmallRegular"
          style={{ color: "var(--text-gray-tertiary)" }}
        >
          {p.heroUnit}
        </span>
      </div>
      <div
        className="BodyXSmallRegular"
        style={{
          color: "var(--text-gray-secondary)",
          marginTop: "var(--spacing-02)",
        }}
      >
        {p.heroLabel}
      </div>
      <div
        className="BodyXSmallRegular"
        style={{
          color: "var(--text-gray-tertiary)",
          marginTop: 2,
        }}
      >
        {p.heroDelta}
      </div>
    </button>
  );
}

function PillarChart({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  const categories = p.plants.map((pl) => pl.code);
  const data = p.plants.map((pl) => pl.value);

  return (
    <ColumnChart
      title={p.chartTitle}
      titleSize="Small"
      categories={categories}
      series={[
        {
          name: p.name,
          data,
          color: STATUS_BG[p.badgeStatus],
        },
      ]}
      showLegend={false}
      onCategoryClick={(code) => onDrill(code)}
    />
  );
}

function PillarSubChips({ chips }: { chips: SubChip[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "var(--spacing-02)",
      }}
    >
      {chips.map((c) => (
        <Card key={c.label} elevation="None" padding="spacing.3">
          <div
            className="BodyXSmallMedium"
            style={{
              color: "var(--text-gray-tertiary)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {c.label}
          </div>
          <div
            className="BodySmallSemibold"
            style={{
              fontVariantNumeric: "tabular-nums",
              marginTop: 2,
            }}
          >
            {c.value}
          </div>
        </Card>
      ))}
    </div>
  );
}

function PillarSparkline({ p }: { p: Pillar }) {
  const categories = p.trend7d.map((t) => t.label);
  const data = p.trend7d.map((t) => t.value);
  const last = p.trend7d[p.trend7d.length - 1]?.status ?? "green";

  return (
    <AreaChart
      title="Last 7 days"
      titleSize="Small"
      categories={categories}
      series={[
        {
          name: p.name,
          data,
          color: STATUS_TEXT[last],
        },
      ]}
      showLegend={false}
      smooth
    />
  );
}

function PillarInsight({ p }: { p: Pillar }) {
  const color = SEVERITY_COLOR[p.insightSeverity];
  const bg =
    p.insightSeverity === "bad"
      ? "var(--background-error-secondary)"
      : p.insightSeverity === "warn"
        ? "var(--background-warning-secondary)"
        : "var(--background-positive-secondary)";
  return (
    <div
      className="BodyXSmallRegular"
      style={{
        borderLeft: `2px solid ${color}`,
        background: bg,
        color,
        padding: "var(--spacing-02) var(--spacing-03)",
        borderRadius: "0 var(--global-border-radius-medium) var(--global-border-radius-medium) 0",
      }}
    >
      {p.insightText}
    </div>
  );
}
