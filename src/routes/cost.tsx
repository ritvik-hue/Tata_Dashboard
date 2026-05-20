import { useMemo, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/KpiCard";
import { PlantSelector } from "@/components/PlantSelector";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PlantRanking } from "@/components/PlantRanking";
import { LineCarousel } from "@/components/LineCarousel";
import { ParetoChart } from "@/components/ParetoChart";
import { DateRangePicker, DEFAULT_RANGE, type DateRange } from "@/components/DateRangePicker";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PLANTS, LINES, MACHINES, lineById, plantById, plantTrend } from "@/lib/mock-data";
import { IndianRupee, Zap, Boxes, Users, Factory, TrendingUp, ArrowRight, Lightbulb, Clock, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const costSearch = z.object({ plant: z.string().optional(), line: z.string().optional() });

export const Route = createFileRoute("/cost")({
  head: () => ({ meta: [{ title: "Cost — FMCG MES" }] }),
  validateSearch: costSearch,
  component: CostPage,
});

// ─── Deterministic per-machine cost model ─────────────────────────────────
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 0xffffffff;
}
const r = (seed: string, lo: number, hi: number) => lo + hash(seed) * (hi - lo);
const round = (n: number) => Math.round(n);

interface CostBreakdown {
  energy: number;     // ₹ MTD
  material: number;   // ₹ MTD
  labor: number;      // ₹ MTD
  overhead: number;   // ₹ MTD
  total: number;      // ₹
  units: number;      // units produced MTD (for cost / unit)
  budget: number;     // ₹ monthly budget
}

function machineCost(machineId: string): CostBreakdown {
  const energy = round(r(machineId + "ce", 8000, 32000));
  const material = round(r(machineId + "cm", 18000, 95000));
  const labor = round(r(machineId + "cl", 6000, 22000));
  const overhead = round(r(machineId + "co", 3000, 11000));
  const total = energy + material + labor + overhead;
  const units = round(r(machineId + "cu", 6000, 48000));
  // Budget ≈ a 0.95–1.10× factor on actual, so most machines run near plan,
  // a few are over.
  const budgetFactor = r(machineId + "cb", 0.90, 1.10);
  const budget = round(total / budgetFactor);
  return { energy, material, labor, overhead, total, units, budget };
}

/** Last-month numbers — deterministic per-machine multiplier so MTD vs last
 *  month produces a stable ±15% comparison. */
function machineCostPrev(machineId: string): CostBreakdown {
  const c = machineCost(machineId);
  const mult = (suffix: string) => 0.85 + r(machineId + suffix, 0, 0.30);
  return {
    energy:   round(c.energy   * mult("pe")),
    material: round(c.material * mult("pm")),
    labor:    round(c.labor    * mult("pl")),
    overhead: round(c.overhead * mult("po")),
    total:    round(c.total    * mult("pt")),
    units:    round(c.units    * mult("pu")),
    budget:   c.budget, // budget is the same across months
  };
}

function aggregate(costs: CostBreakdown[]): CostBreakdown {
  if (!costs.length) return { energy: 0, material: 0, labor: 0, overhead: 0, total: 0, units: 0, budget: 0 };
  return costs.reduce((acc, c) => ({
    energy:   acc.energy   + c.energy,
    material: acc.material + c.material,
    labor:    acc.labor    + c.labor,
    overhead: acc.overhead + c.overhead,
    total:    acc.total    + c.total,
    units:    acc.units    + c.units,
    budget:   acc.budget   + c.budget,
  }), { energy: 0, material: 0, labor: 0, overhead: 0, total: 0, units: 0, budget: 0 });
}

const fmtINR = (n: number) => {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)} L`;
  if (n >= 1_000) return `₹${(n / 1_000).toFixed(1)} K`;
  return `₹${n.toLocaleString("en-IN")}`;
};

const variancePct = (actual: number, budget: number) =>
  budget > 0 ? ((actual - budget) / budget) * 100 : 0;

const varianceAccent = (v: number): "running" | "warning" | "down" =>
  v <= 1 ? "running" : v <= 5 ? "warning" : "down";

function CostPage() {
  const loading = useInitialLoad(400);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/cost" });
  const plantId = search.plant && PLANTS.some((p) => p.id === search.plant) ? search.plant : undefined;
  const lineId = search.line && LINES.some((l) => l.id === search.line && l.plantId === plantId) ? search.line : undefined;

  const setPlant = (id: string | undefined) => navigate({ search: id ? { plant: id } : {} });
  const setLine = (id: string | undefined) => navigate({ search: id ? { plant: plantId, line: id } : { plant: plantId } });

  // Build cost tree (current month + previous month for comparison hints)
  const plantCosts = useMemo(() => PLANTS.map((p) => {
    const plantLines = LINES.filter((l) => l.plantId === p.id);
    const lines = plantLines.map((l) => {
      const machines = MACHINES.filter((m) => m.lineId === l.id);
      const machineRows = machines.map((m) => ({
        machine: m,
        cost: machineCost(m.id),
        prev: machineCostPrev(m.id),
      }));
      return {
        line: l,
        machines: machineRows,
        cost: aggregate(machineRows.map((mr) => mr.cost)),
        prev: aggregate(machineRows.map((mr) => mr.prev)),
      };
    });
    return {
      plant: p,
      lines,
      cost: aggregate(lines.map((ll) => ll.cost)),
      prev: aggregate(lines.map((ll) => ll.prev)),
    };
  }), []);

  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);

  if (loading) return <PageSkeleton kpis={5} rows={6} />;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold tracking-tight">Cost</h1>
        <PlantSelector value={plantId} onChange={setPlant} label="" />
      </div>

      <Tabs defaultValue="live">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <TabsList>
            <TabsTrigger value="live">Live</TabsTrigger>
            <TabsTrigger value="analysis">Analysis</TabsTrigger>
            <TabsTrigger value="recommend">Recommendations</TabsTrigger>
          </TabsList>
          <DateRangePicker value={range} onChange={setRange} />
        </div>
        <TabsContent value="live" className="mt-4 space-y-4">
          {plantId
            ? <SinglePlantView plantId={plantId} lineId={lineId} setLine={setLine} plantCosts={plantCosts} />
            : <AllPlantsView plantCosts={plantCosts} setPlant={setPlant} />}
        </TabsContent>
        <TabsContent value="analysis" className="mt-4 space-y-4">
          <CostAnalysisTab plantId={plantId} plantCosts={plantCosts} />
        </TabsContent>
        <TabsContent value="recommend" className="mt-4 space-y-4">
          <CostRecommendationsTab plantId={plantId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Two-line hint for cost KPIs: target above, last-month delta below.
 *  For cost, lower is better — so an UP movement is rendered in red, DOWN in green. */
function CostHint({
  target, current, prev, prefix = "Target",
}: {
  target?: string;
  current: number;
  prev: number;
  prefix?: string;
}) {
  const delta = prev > 0 ? ((current - prev) / prev) * 100 : 0;
  const up = delta >= 0;
  const arrow = up ? "↑" : "↓";
  const tone = up ? "text-status-down" : "text-status-running";
  return (
    <span className="block space-y-0.5">
      {target && <span className="block">{prefix} {target}</span>}
      <span className="block">
        Last Month {fmtINR(prev)}{" "}
        <span className={cn("font-medium", tone)}>
          {arrow} {Math.abs(delta).toFixed(1)}%
        </span>
      </span>
    </span>
  );
}

/* ────────────────────────── All Plants view ──────────────────────────── */

type PlantCostEntry = {
  plant: typeof PLANTS[number];
  lines: {
    line: typeof LINES[number];
    machines: { machine: typeof MACHINES[number]; cost: CostBreakdown; prev: CostBreakdown }[];
    cost: CostBreakdown;
    prev: CostBreakdown;
  }[];
  cost: CostBreakdown;
  prev: CostBreakdown;
};

function AllPlantsView({
  plantCosts, setPlant,
}: {
  plantCosts: PlantCostEntry[];
  setPlant: (id: string | undefined) => void;
}) {
  const group = aggregate(plantCosts.map((p) => p.cost));
  const groupPrev = aggregate(plantCosts.map((p) => p.prev));
  const variance = variancePct(group.total, group.budget);
  const costPerUnit = group.units > 0 ? group.total / group.units : 0;
  const targetCpu = group.budget > 0 && group.units > 0 ? group.budget / group.units : 0;
  const cpuPrev = groupPrev.units > 0 ? groupPrev.total / groupPrev.units : 0;

  // 30-day cost trend per plant (₹ per day proxied as ₹ / 30 of MTD total)
  const totalTrend = useMemo(() => {
    const baseline: Record<string, number> = {};
    plantCosts.forEach((p) => { baseline[p.plant.id] = p.cost.total / 30; });
    return plantTrend(baseline, { days: 30, variance: 0.08, seed: 81, decimals: 0 });
  }, [plantCosts]);

  return (
    <>
      {/* Top KPIs — actual vs target with status tone + last-month comparison */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Total Cost · MTD"
          value={fmtINR(group.total)}
          accent={varianceAccent(variance)}
          icon={<IndianRupee className="size-4" />}
          hint={<CostHint
            target={`${fmtINR(group.budget)} · ${variance >= 0 ? "+" : ""}${variance.toFixed(1)}% vs plan`}
            current={group.total}
            prev={groupPrev.total}
            prefix="Budget"
          />}
        />
        <KpiCard
          label="Energy Cost"
          value={fmtINR(group.energy)}
          accent={varianceAccent(variancePct(group.energy, group.budget * 0.16))}
          icon={<Zap className="size-4" />}
          hint={<CostHint target={fmtINR(group.budget * 0.16)} current={group.energy} prev={groupPrev.energy} />}
        />
        <KpiCard
          label="Material Cost"
          value={fmtINR(group.material)}
          accent={varianceAccent(variancePct(group.material, group.budget * 0.58))}
          icon={<Boxes className="size-4" />}
          hint={<CostHint target={fmtINR(group.budget * 0.58)} current={group.material} prev={groupPrev.material} />}
        />
        <KpiCard
          label="Labor Cost"
          value={fmtINR(group.labor)}
          accent={varianceAccent(variancePct(group.labor, group.budget * 0.18))}
          icon={<Users className="size-4" />}
          hint={<CostHint target={fmtINR(group.budget * 0.18)} current={group.labor} prev={groupPrev.labor} />}
        />
        <KpiCard
          label="Cost / Unit"
          value={`₹${costPerUnit.toFixed(2)}`}
          accent={costPerUnit <= targetCpu * 1.02 ? "running" : costPerUnit <= targetCpu * 1.08 ? "warning" : "down"}
          icon={<TrendingUp className="size-4" />}
          hint={<CostHint target={`₹${targetCpu.toFixed(2)}`} current={costPerUnit} prev={cpuPrev} />}
        />
      </div>

      {/* Plant trend + ranking (lowerIsBetter — cheaper plant ranks higher) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 bg-surface">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Daily cost · last 30 days · by plant</CardTitle>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">₹ / day · lower = better</span>
            </div>
          </CardHeader>
          <CardContent>
            <PlantTrendChart
              data={totalTrend}
              plants={plantCosts.map((p) => ({ id: p.plant.id, name: p.plant.name, code: p.plant.name.replace(" Plant", "") }))}
              yDomain={["auto", "auto"]}
              yFormat={(v) => fmtINR(v)}
              valueFormat={(v) => `${fmtINR(v)}/day`}
              height={240}
            />
          </CardContent>
        </Card>
        <PlantRanking
          title="Plant Ranking · Cost"
          hint="cheapest → most expensive"
          onPick={(id) => setPlant(id)}
          lowerIsBetter
          rows={plantCosts.map((p) => ({
            plantId: p.plant.id,
            name: p.plant.name,
            location: p.plant.location,
            value: p.cost.total,
            formatted: fmtINR(p.cost.total),
            meta: `${variancePct(p.cost.total, p.cost.budget) >= 0 ? "+" : ""}${variancePct(p.cost.total, p.cost.budget).toFixed(1)}% vs plan`,
            trend: totalTrend.map((d) => d[p.plant.id] as number),
          }))}
        />
      </div>

      {/* Plant comparison table — top contributor first */}
      <Card className="bg-surface">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Plants · top contributor → least</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border">
                <th className="text-left font-medium py-2 pr-3">Plant</th>
                <th className="text-right font-medium py-2 pr-3">Total · MTD</th>
                <th className="text-right font-medium py-2 pr-3">Energy</th>
                <th className="text-right font-medium py-2 pr-3">Material</th>
                <th className="text-right font-medium py-2 pr-3">Labor</th>
                <th className="text-right font-medium py-2 pr-3">Cost / Unit</th>
                <th className="text-right font-medium py-2 pr-3">Variance vs Plan</th>
                <th className="text-right font-medium py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {[...plantCosts].sort((a, b) => b.cost.total - a.cost.total).map((p) => {
                const v = variancePct(p.cost.total, p.cost.budget);
                const cpu = p.cost.units > 0 ? p.cost.total / p.cost.units : 0;
                const vTone =
                  v <= 1 ? "text-status-running"
                  : v <= 5 ? "text-status-warning"
                  : "text-status-down";
                return (
                  <tr
                    key={p.plant.id}
                    onClick={() => setPlant(p.plant.id)}
                    className="border-b border-border last:border-0 hover:bg-sidebar-accent/40 cursor-pointer transition"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <Factory className="size-4 text-primary" />
                        <div>
                          <div className="font-medium">{p.plant.name}</div>
                          <div className="text-[11px] text-muted-foreground">{p.plant.location}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right num font-semibold">{fmtINR(p.cost.total)}</td>
                    <td className="py-3 pr-3 text-right num text-muted-foreground">{fmtINR(p.cost.energy)}</td>
                    <td className="py-3 pr-3 text-right num text-muted-foreground">{fmtINR(p.cost.material)}</td>
                    <td className="py-3 pr-3 text-right num text-muted-foreground">{fmtINR(p.cost.labor)}</td>
                    <td className="py-3 pr-3 text-right num">₹{cpu.toFixed(2)}</td>
                    <td className={cn("py-3 pr-3 text-right num font-medium", vTone)}>
                      {v >= 0 ? "+" : ""}{v.toFixed(1)}%
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <ArrowRight className="size-4 inline-block text-muted-foreground" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}

/* ────────────────────────── Single Plant view ─────────────────────────── */

function SinglePlantView({
  plantId, lineId, setLine, plantCosts,
}: {
  plantId: string;
  lineId: string | undefined;
  setLine: (id: string | undefined) => void;
  plantCosts: PlantCostEntry[];
}) {
  const plant = plantCosts.find((p) => p.plant.id === plantId);
  if (!plant) return null;
  const scopeLines = lineId ? plant.lines.filter((l) => l.line.id === lineId) : plant.lines;
  const scope = aggregate(scopeLines.map((l) => l.cost));
  const scopePrev = aggregate(scopeLines.map((l) => l.prev));
  const variance = variancePct(scope.total, scope.budget);
  const cpu = scope.units > 0 ? scope.total / scope.units : 0;
  const targetCpu = scope.budget > 0 && scope.units > 0 ? scope.budget / scope.units : 0;
  const cpuPrev = scopePrev.units > 0 ? scopePrev.total / scopePrev.units : 0;

  // Flatten machines in current scope, sorted top-contributor first.
  const machineRows = scopeLines.flatMap((l) =>
    l.machines.map((mr) => ({ ...mr, line: l.line }))
  ).sort((a, b) => b.cost.total - a.cost.total);

  return (
    <>
      <LineCarousel
        plantId={plantId}
        value={lineId}
        onChange={setLine}
        showOutput={false}
        kpiFor={(l) => {
          const lc = plant.lines.find((pl) => pl.line.id === l.id);
          const lcost = lc?.cost.total ?? 0;
          const lbudget = lc?.cost.budget ?? 0;
          const v = variancePct(lcost, lbudget);
          return {
            label: "Cost · MTD",
            value: fmtINR(lcost),
            tone: v <= 1 ? "green" : v <= 5 ? "amber" : "red",
          };
        }}
      />

      {/* KPI cards scoped to plant (or line) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label={lineId ? "Line Cost · MTD" : "Plant Cost · MTD"}
          value={fmtINR(scope.total)}
          accent={varianceAccent(variance)}
          icon={<IndianRupee className="size-4" />}
          hint={<CostHint
            target={`${fmtINR(scope.budget)} · ${variance >= 0 ? "+" : ""}${variance.toFixed(1)}% vs plan`}
            current={scope.total}
            prev={scopePrev.total}
            prefix="Budget"
          />}
        />
        <KpiCard
          label="Energy"
          value={fmtINR(scope.energy)}
          accent={varianceAccent(variancePct(scope.energy, scope.budget * 0.16))}
          icon={<Zap className="size-4" />}
          hint={<CostHint target={fmtINR(scope.budget * 0.16)} current={scope.energy} prev={scopePrev.energy} />}
        />
        <KpiCard
          label="Material"
          value={fmtINR(scope.material)}
          accent={varianceAccent(variancePct(scope.material, scope.budget * 0.58))}
          icon={<Boxes className="size-4" />}
          hint={<CostHint target={fmtINR(scope.budget * 0.58)} current={scope.material} prev={scopePrev.material} />}
        />
        <KpiCard
          label="Labor"
          value={fmtINR(scope.labor)}
          accent={varianceAccent(variancePct(scope.labor, scope.budget * 0.18))}
          icon={<Users className="size-4" />}
          hint={<CostHint target={fmtINR(scope.budget * 0.18)} current={scope.labor} prev={scopePrev.labor} />}
        />
        <KpiCard
          label="Cost / Unit"
          value={`₹${cpu.toFixed(2)}`}
          accent={cpu <= targetCpu * 1.02 ? "running" : cpu <= targetCpu * 1.08 ? "warning" : "down"}
          icon={<TrendingUp className="size-4" />}
          hint={<CostHint target={`₹${targetCpu.toFixed(2)}`} current={cpu} prev={cpuPrev} />}
        />
      </div>

      {/* Machine list — top contributor → least */}
      <Card className="bg-surface">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Machines · top contributor → least</CardTitle>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{machineRows.length} machines</span>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border">
                <th className="text-left font-medium py-2 pr-3">Machine</th>
                <th className="text-left font-medium py-2 pr-3">Line</th>
                <th className="text-right font-medium py-2 pr-3">Total · MTD</th>
                <th className="text-right font-medium py-2 pr-3">Last Month</th>
                <th className="text-right font-medium py-2 pr-3">Energy</th>
                <th className="text-right font-medium py-2 pr-3">Material</th>
                <th className="text-right font-medium py-2 pr-3">Labor</th>
                <th className="text-right font-medium py-2 pr-3">Cost / Unit</th>
                <th className="text-right font-medium py-2 pr-3">vs Plan</th>
                <th className="text-right font-medium py-2 pr-3">Share</th>
              </tr>
            </thead>
            <tbody>
              {machineRows.map((mr, i) => {
                const v = variancePct(mr.cost.total, mr.cost.budget);
                const mcpu = mr.cost.units > 0 ? mr.cost.total / mr.cost.units : 0;
                const share = scope.total > 0 ? (mr.cost.total / scope.total) * 100 : 0;
                const vTone =
                  v <= 1 ? "text-status-running"
                  : v <= 5 ? "text-status-warning"
                  : "text-status-down";
                const lmDelta = mr.prev.total > 0 ? ((mr.cost.total - mr.prev.total) / mr.prev.total) * 100 : 0;
                const lmUp = lmDelta >= 0;
                const lmTone = lmUp ? "text-status-down" : "text-status-running";
                return (
                  <tr key={mr.machine.id} className="border-b border-border last:border-0 hover:bg-sidebar-accent/30 transition">
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground num w-5 text-right">{i + 1}</span>
                        <div>
                          <div className="font-medium">{mr.machine.name}</div>
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{mr.machine.type}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">{lineById(mr.line.id)?.name}</td>
                    <td className="py-2 pr-3 text-right num font-semibold">{fmtINR(mr.cost.total)}</td>
                    <td className="py-2 pr-3 text-right num">
                      <div className="text-muted-foreground">{fmtINR(mr.prev.total)}</div>
                      <div className={cn("text-[10px] font-medium", lmTone)}>
                        {lmUp ? "↑" : "↓"} {Math.abs(lmDelta).toFixed(1)}%
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right num text-muted-foreground">{fmtINR(mr.cost.energy)}</td>
                    <td className="py-2 pr-3 text-right num text-muted-foreground">{fmtINR(mr.cost.material)}</td>
                    <td className="py-2 pr-3 text-right num text-muted-foreground">{fmtINR(mr.cost.labor)}</td>
                    <td className="py-2 pr-3 text-right num">₹{mcpu.toFixed(2)}</td>
                    <td className={cn("py-2 pr-3 text-right num font-medium", vTone)}>
                      {v >= 0 ? "+" : ""}{v.toFixed(1)}%
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <div className="inline-flex items-center gap-2 justify-end w-full">
                        <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${Math.min(100, share)}%` }} />
                        </div>
                        <span className="num text-xs w-10 text-right">{share.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}

/* ────────────────────────── Analysis tab ───────────────────────── */

function CostAnalysisTab({
  plantId, plantCosts,
}: { plantId?: string; plantCosts: PlantCostEntry[] }) {
  const scope = plantId
    ? plantCosts.filter((p) => p.plant.id === plantId)
    : plantCosts;
  const group = aggregate(scope.map((p) => p.cost));
  const groupPrev = aggregate(scope.map((p) => p.prev));
  const scopeName = plantId ? plantById(plantId)?.name : "All Plants";

  const mixPareto = [
    { label: "Material", value: group.material },
    { label: "Energy",   value: group.energy   },
    { label: "Labor",    value: group.labor    },
    { label: "Overhead", value: group.overhead },
  ];

  const offenders = plantId
    ? scope.flatMap((p) => p.lines.flatMap((l) =>
        l.machines.map((mr) => ({ label: `${l.line.name} · ${mr.machine.name}`, value: mr.cost.total })),
      ))
    : scope.flatMap((p) => p.lines.map((l) => ({ label: `${p.plant.name.replace(" Plant", "")} · ${l.line.name}`, value: l.cost.total })));

  const categoryDelta = [
    { name: "Energy",   curr: group.energy,   prev: groupPrev.energy   },
    { name: "Material", curr: group.material, prev: groupPrev.material },
    { name: "Labor",    curr: group.labor,    prev: groupPrev.labor    },
    { name: "Overhead", curr: group.overhead, prev: groupPrev.overhead },
  ];

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Cost mix · {scopeName}</CardTitle></CardHeader>
          <CardContent>
            <ParetoChart data={mixPareto} valueAxisLabel="Cost (₹)" valueFormat={fmtINR} barColor="#F1893F" topN={0} height={300} />
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 cost contributors · {scopeName}</CardTitle></CardHeader>
          <CardContent>
            <ParetoChart data={offenders} valueAxisLabel="Cost (₹)" valueFormat={fmtINR} barColor="#EF4444" topN={10} height={300} />
          </CardContent>
        </Card>
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Month-over-month change · by category</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {categoryDelta.map((c) => {
            const delta = c.prev > 0 ? ((c.curr - c.prev) / c.prev) * 100 : 0;
            const up = delta >= 0;
            const tone = up ? "text-status-down" : "text-status-running";
            return (
              <div key={c.name}>
                <div className="flex items-baseline justify-between text-xs gap-2">
                  <span className="font-medium">{c.name}</span>
                  <span className="num tabular-nums">
                    <span className="text-muted-foreground">{fmtINR(c.prev)} → </span>
                    <span className="text-foreground font-semibold">{fmtINR(c.curr)}</span>
                    <span className={cn("ml-2 font-medium", tone)}>
                      {up ? "↑" : "↓"} {Math.abs(delta).toFixed(1)}%
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                  <div className={cn("h-full", up ? "bg-status-down" : "bg-status-running")}
                       style={{ width: `${Math.min(100, Math.abs(delta) * 4)}%` }} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </>
  );
}

/* ──────────────────────── Recommendations tab ──────────────────── */

function CostRecommendationsTab({ plantId }: { plantId?: string }) {
  const scope = plantId ? plantById(plantId)?.name : "All Plants";
  const recs = [
    { priority: "high", category: "Material", title: "Negotiate masala spice rate · Pune supplier",
      body: "Spot price drifted +6% in 30d while contract anchors at 2024 rate. Renegotiation could unlock 4–5% material savings.",
      impact: "₹3.4 L / mo" },
    { priority: "high", category: "Energy", title: "Power-factor correction · Pune & Nashik",
      body: "Avg PF 0.86 vs ≥0.95 target. ₹42K/mo APFC penalty + 2.1% line losses. Capacitor bank rebalance — 7-month payback.",
      impact: "₹1.8 L / mo" },
    { priority: "med", category: "Labor", title: "Overtime reduction · Pune masala packer",
      body: "OT hours +18% MoM driven by Masala Line 2 cartoner downtime. Address root-cause downtime to save labor cost.",
      impact: "₹95 K / mo" },
    { priority: "med", category: "Energy", title: "Compressed-air leak audit · group-wide",
      body: "Baseline drift +9%/14d across 4 plants. Ultrasonic survey + tag-out 80+ leaks.",
      impact: "₹2.1 L / mo" },
    { priority: "med", category: "Material", title: "Switch to consolidated film supplier",
      body: "Single-source agreement on flexible packaging film. Volume discount 3–4%, plus ₹40K/mo freight saved.",
      impact: "₹1.2 L / mo" },
    { priority: "low", category: "Overhead", title: "Recover MEIS / RoDTEP export incentives",
      body: "April–May filings pending for Bangalore juice exports. Estimated incentive recovery.",
      impact: "₹65 K · one-off" },
  ];

  const tone = (p: string) =>
    p === "high" ? "bg-status-down/15 text-status-down border-status-down/40"
    : p === "med"  ? "bg-status-warning/15 text-status-warning border-status-warning/40"
    : "bg-status-running/15 text-status-running border-status-running/40";

  return (
    <Card className="bg-surface">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">Top Cost-saving Recommendations · {scope}</CardTitle>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{recs.length} actions</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {recs.map((r, i) => (
          <div key={i} className="rounded-md border border-border bg-card p-3 flex items-start gap-3 hover:border-primary/40 transition">
            <span className="size-8 rounded-md grid place-items-center bg-primary/10 text-primary shrink-0">
              <Lightbulb className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <Badge className={cn("rounded-full border text-[10px] uppercase tracking-wider", tone(r.priority))} variant="outline">{r.priority}</Badge>
                <Badge variant="outline" className="rounded-full text-[10px] uppercase tracking-wider">{r.category}</Badge>
                <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1"><Clock className="size-3" /> open</span>
              </div>
              <div className="text-sm font-medium leading-tight">{r.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{r.body}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Impact</div>
              <div className="num text-sm font-semibold text-status-running">{r.impact}</div>
            </div>
          </div>
        ))}
        <div className="text-[11px] text-muted-foreground flex items-center gap-1 pt-2">
          <AlertTriangle className="size-3" /> Recommendations refresh daily based on current cost trends.
        </div>
      </CardContent>
    </Card>
  );
}
