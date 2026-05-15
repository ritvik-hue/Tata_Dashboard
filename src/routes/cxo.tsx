import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { PLANTS, oeeByPlant } from "@/lib/mock-data";
import { useShift } from "@/lib/shift";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { Shield, ShieldCheck, IndianRupee, TrendingUp, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/cxo")({
  head: () => ({ meta: [{ title: "CXO Operations — FMCG MES" }] }),
  component: CXODashboard,
});

type Status = "green" | "amber" | "red";
type Severity = "good" | "warn" | "bad";

const STATUS_TOKEN: Record<Status, string> = {
  green: "var(--chart-fill-green)",
  amber: "var(--chart-fill-amber)",
  red:   "var(--chart-fill-red)",
};

const PLANT_CODE: Record<string, string> = {
  P1: "PUN", P2: "IND", P3: "NSK", P4: "MUM", P5: "BLR",
};
const CODE_TO_PID: Record<string, string> = Object.fromEntries(
  Object.entries(PLANT_CODE).map(([pid, code]) => [code, pid]),
);

type PillarId = "safety" | "quality" | "cost" | "productivity" | "sustainability";

interface PlantValue { code: string; value: number; status: Status; }
interface Pillar {
  id: PillarId;
  name: string;
  icon: React.ReactNode;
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
  chartYRange?: { min: number; max: number };
  chartYFormat?: (v: number) => string;
  insightText: React.ReactNode;
  insightSeverity: Severity;
}

const statusFor = (
  thresholds: { red: (v: number) => boolean; amber: (v: number) => boolean },
  v: number,
): Status => (thresholds.red(v) ? "red" : thresholds.amber(v) ? "amber" : "green");

const worstStatus = (rows: { status: Status }[]): Status =>
  rows.some((r) => r.status === "red") ? "red"
  : rows.some((r) => r.status === "amber") ? "amber"
  : "green";

const countByStatus = (rows: { status: Status }[], ...wanted: Status[]) =>
  rows.filter((r) => wanted.includes(r.status)).length;

function buildPillars(factor: number): Pillar[] {
  const codes = PLANTS.map((p) => PLANT_CODE[p.id]);
  // Inverse factor for "lower-is-better" metrics (cost variance, carbon intensity).
  const invFactor = factor === 0 ? 1 : 1 / factor;

  // Safety · days since LTI · higher = better
  const safetyV: Record<string, number> = { PUN: 412, IND: 295, NSK: 198, MUM: 76, BLR: 247 };
  const safetyPlants: PlantValue[] = codes.map((c) => ({
    code: c, value: safetyV[c],
    status: statusFor({ red: (v) => v < 100, amber: (v) => v < 200 }, safetyV[c]),
  }));

  // Quality · first-pass yield · higher = better → multiply by factor
  const qualityV: Record<string, number> = { PUN: 96.8, IND: 96.5, NSK: 95.1, MUM: 93.4, BLR: 97.2 };
  const qualityPlants: PlantValue[] = codes.map((c) => {
    const v = +(qualityV[c] * factor).toFixed(1);
    return { code: c, value: v, status: statusFor({ red: (vv) => vv < 95, amber: (vv) => vv < 97 }, v) };
  });
  const groupFPY = +(qualityPlants.reduce((s, p) => s + p.value, 0) / qualityPlants.length).toFixed(1);

  // Cost · budget variance MTD · lower = better → off-shifts run worse (inverse)
  const costV: Record<string, number> = { PUN: -0.8, IND: 1.6, NSK: 2.4, MUM: 6.2, BLR: -1.2 };
  const costPlants: PlantValue[] = codes.map((c) => {
    const v = +(costV[c] * invFactor).toFixed(1);
    return { code: c, value: v, status: statusFor({ red: (vv) => vv > 5, amber: (vv) => vv > 1 }, v) };
  });
  const groupCost = +(costPlants.reduce((s, p) => s + p.value, 0) / costPlants.length).toFixed(1);

  // Productivity · OEE (derived from mock-data) · higher = better → multiply by factor
  const oeePct: Record<string, number> = {};
  PLANTS.forEach((p) => { oeePct[PLANT_CODE[p.id]] = +(oeeByPlant(p.id).oee * 100 * factor).toFixed(1); });
  const productivityPlants: PlantValue[] = codes.map((c) => ({
    code: c, value: oeePct[c],
    status: statusFor({ red: (v) => v < 70, amber: (v) => v < 75 }, oeePct[c]),
  }));
  const groupOEE = +(
    productivityPlants.reduce((s, p) => s + p.value, 0) / productivityPlants.length
  ).toFixed(1);

  // Sustainability · carbon intensity · lower = better → off-shifts pollute more (inverse)
  const sustV: Record<string, number> = { PUN: 0.16, IND: 0.17, NSK: 0.18, MUM: 0.23, BLR: 0.15 };
  const sustPlants: PlantValue[] = codes.map((c) => {
    const v = +(sustV[c] * invFactor).toFixed(2);
    return { code: c, value: v, status: statusFor({ red: (vv) => vv > 0.22, amber: (vv) => vv > 0.19 }, v) };
  });
  const groupSust = +(sustPlants.reduce((s, p) => s + p.value, 0) / sustPlants.length).toFixed(2);

  return [
    {
      id: "safety", name: "Safety", icon: <Shield className="size-3.5" />,
      heroValue: "247", heroUnit: "days", heroLabel: "Since group-wide LTI",
      heroDelta: "↑ 30 vs last month",
      badgeCount: countByStatus(safetyPlants, "red"),
      badgeLabel: "at risk", badgeStatus: worstStatus(safetyPlants),
      plants: safetyPlants,
      chartTitle: "Days since last LTI · by plant",
      insightText: <><b className="font-semibold">Mumbai</b> 76 days · CAPA overdue from March incident</>,
      insightSeverity: "bad",
    },
    {
      id: "quality", name: "Quality", icon: <ShieldCheck className="size-3.5" />,
      heroValue: groupFPY.toFixed(1), heroUnit: "%", heroLabel: "Group first-pass yield",
      heroDelta: "↓ 0.4% vs last month · target 97%",
      heroSeverity: "warn",
      badgeCount: countByStatus(qualityPlants, "red", "amber"),
      badgeLabel: "below", badgeStatus: worstStatus(qualityPlants),
      plants: qualityPlants,
      chartTitle: "First-pass yield · by plant",
      chartYRange: { min: 92, max: 100 },
      chartYFormat: (v) => `${v}%`,
      insightText: <><b className="font-semibold">Mumbai</b> FPY 93.4% · masala packer driving group drag</>,
      insightSeverity: "warn",
    },
    {
      id: "cost", name: "Cost", icon: <IndianRupee className="size-3.5" />,
      heroValue: `${groupCost > 0 ? "+" : ""}${groupCost.toFixed(1)}`, heroUnit: "%", heroLabel: "Group budget variance MTD",
      heroDelta: "↑ 1.1% worsening vs last month",
      heroSeverity: "bad",
      badgeCount: countByStatus(costPlants, "red"),
      badgeLabel: "over", badgeStatus: worstStatus(costPlants),
      plants: costPlants,
      chartTitle: "Budget variance · by plant",
      chartYFormat: (v) => `${v > 0 ? "+" : ""}${v}%`,
      insightText: <><b className="font-semibold">Mumbai</b> +6.2% · raw material price + yield drop both hit</>,
      insightSeverity: "bad",
    },
    {
      id: "productivity", name: "Productivity", icon: <TrendingUp className="size-3.5" />,
      heroValue: String(groupOEE), heroUnit: "%", heroLabel: "Group OEE · target 75%",
      heroDelta: "↑ 1.2% vs last month",
      heroSeverity: groupOEE >= 75 ? "good" : groupOEE >= 70 ? "warn" : "bad",
      badgeCount: countByStatus(productivityPlants, "red", "amber"),
      badgeLabel: "below", badgeStatus: worstStatus(productivityPlants),
      plants: productivityPlants,
      chartTitle: "OEE · by plant",
      chartYRange: { min: 50, max: 90 },
      chartYFormat: (v) => `${v}%`,
      insightText: <><b className="font-semibold">Mumbai</b> OEE 60% · sachet packer down · maintenance plan due</>,
      insightSeverity: "warn",
    },
    {
      id: "sustainability", name: "Sustainability", icon: <Leaf className="size-3.5" />,
      heroValue: groupSust.toFixed(2), heroUnit: "tCO₂e/t", heroLabel: "Group carbon intensity",
      heroDelta: "↓ 8% YoY · -30% target by 2030",
      badgeCount: countByStatus(sustPlants, "red", "amber"),
      badgeLabel: "off track", badgeStatus: worstStatus(sustPlants),
      plants: sustPlants,
      chartTitle: "Carbon intensity · by plant",
      chartYRange: { min: 0.10, max: 0.25 },
      chartYFormat: (v) => v.toFixed(2),
      insightText: <>Renewable share 34% · pace below 50% by 2027 target</>,
      insightSeverity: "warn",
    },
  ];
}

/* ─────────────────────────── page ─────────────────────────── */

type DrillHandler = (plantCode?: string) => void;

function CXODashboard() {
  const loading = useInitialLoad(300);
  const { factor } = useShift();
  const pillars = useMemo(() => buildPillars(factor), [factor]);
  const navigate = useNavigate();

  const drillTo = useCallback(
    (pillarId: PillarId, plantCode?: string) => {
      const plantId = plantCode ? CODE_TO_PID[plantCode] : undefined;
      const search = plantId ? { plant: plantId } : {};
      switch (pillarId) {
        case "safety":         navigate({ to: "/safety",         search }); break;
        case "quality":        navigate({ to: "/quality",        search }); break;
        case "cost":           navigate({ to: "/maintenance",    search }); break;
        case "productivity":   navigate({ to: "/production",     search }); break;
        case "sustainability": navigate({ to: "/sustainability", search }); break;
      }
    },
    [navigate],
  );

  if (loading) return <PageSkeleton kpis={5} rows={0} />;

  const month = new Date().toLocaleString("default", { month: "long", year: "numeric" });

  return (
    <div className="p-3 h-[calc(100vh-3.5rem)] flex flex-col gap-2 overflow-hidden">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-base font-semibold tracking-tight">CXO Operations</h1>
        <span className="text-xs text-muted-foreground">{month} · {PLANTS.length} plants</span>
      </div>

      <div className="grid grid-cols-5 gap-2 flex-1 min-h-0">
        {pillars.map((p) => (
          <PillarColumn key={p.id} pillar={p} onDrill={(code) => drillTo(p.id, code)} />
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── pillar column ─────────────────────────── */

function PillarColumn({ pillar, onDrill }: { pillar: Pillar; onDrill: DrillHandler }) {
  return (
    <div className="flex flex-col gap-3 bg-card border border-border rounded-lg p-3 min-w-0 min-h-0 overflow-hidden group">
      <PillarHead p={pillar} onDrill={onDrill} />
      <PillarHero p={pillar} onDrill={onDrill} />
      <PillarChart p={pillar} onDrill={onDrill} />
      <PillarInsight p={pillar} />
    </div>
  );
}

function PillarHead({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  const cls = p.badgeStatus === "red"
    ? "bg-status-down/15 text-status-down border-status-down/40"
    : p.badgeStatus === "amber"
      ? "bg-status-warning/15 text-status-warning border-status-warning/40"
      : "bg-status-running/15 text-status-running border-status-running/40";
  return (
    <button
      onClick={() => onDrill()}
      className="flex items-center justify-between gap-2 -mx-1 px-1 py-0.5 rounded text-left hover:bg-accent/30 transition"
      title={`Open ${p.name} dashboard · all plants`}
    >
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <span className="text-muted-foreground">{p.icon}</span>
        {p.name}
      </div>
      <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium", cls)}>
        <span className="size-1.5 rounded-full bg-current" />
        {p.badgeCount} {p.badgeLabel}
      </span>
    </button>
  );
}

function PillarHero({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  const colorCls =
    p.heroSeverity === "bad"  ? "text-status-down"
    : p.heroSeverity === "warn" ? "text-status-warning"
    : p.heroSeverity === "good" ? "text-status-running"
    : "text-foreground";
  return (
    <button
      onClick={() => onDrill()}
      className="text-left -mx-1 px-1 py-1 rounded hover:bg-accent/30 transition cursor-pointer"
      title={`Open ${p.name} dashboard · all plants`}
    >
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className={cn("num text-5xl font-semibold tracking-tight leading-none", colorCls)}>{p.heroValue}</span>
        <span className="text-base text-muted-foreground">{p.heroUnit}</span>
      </div>
      <div className="text-sm text-muted-foreground mt-2 leading-snug">{p.heroLabel}</div>
      <div className="text-xs text-muted-foreground mt-1 leading-snug">{p.heroDelta}</div>
    </button>
  );
}

function PillarChart({ p, onDrill }: { p: Pillar; onDrill: DrillHandler }) {
  const data = p.plants.map((pl) => ({ code: pl.code, value: pl.value, fill: STATUS_TOKEN[pl.status] }));
  return (
    <div className="flex-1 flex flex-col gap-1 min-h-0">
      <div className="text-[10px] text-muted-foreground font-medium">{p.chartTitle}</div>
      <div className="flex-1 min-h-[100px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="code" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
            <YAxis
              domain={p.chartYRange ? [p.chartYRange.min, p.chartYRange.max] : ["auto", "auto"]}
              tickFormatter={p.chartYFormat ?? ((v) => `${v}`)}
              tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              width={34}
            />
            <Tooltip
              contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 11, padding: "4px 8px" }}
              formatter={(v: number) => (p.chartYFormat ? p.chartYFormat(v) : v)}
              labelStyle={{ color: "var(--foreground)" }}
              cursor={{ fill: "var(--accent)", opacity: 0.1 }}
            />
            <Bar
              dataKey="value"
              radius={[3, 3, 0, 0]}
              barSize={16}
              cursor="pointer"
              onClick={(d: { code?: string }) => d?.code && onDrill(d.code)}
            >
              {data.map((d, i) => <Cell key={i} fill={d.fill} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PillarInsight({ p }: { p: Pillar }) {
  const cls =
    p.insightSeverity === "bad"  ? "border-l-status-down bg-status-down/10 text-status-down"
    : p.insightSeverity === "warn" ? "border-l-status-warning bg-status-warning/10 text-status-warning"
    : "border-l-status-running bg-status-running/10 text-status-running";
  return (
    <div className={cn("border-l-2 rounded-r px-2 py-1.5 text-[10px] leading-snug", cls)}>
      {p.insightText}
    </div>
  );
}
