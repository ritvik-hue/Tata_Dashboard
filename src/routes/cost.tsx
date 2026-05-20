import { useMemo } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/KpiCard";
import { PlantSelector } from "@/components/PlantSelector";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PlantRanking } from "@/components/PlantRanking";
import { LineCarousel } from "@/components/LineCarousel";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PLANTS, LINES, MACHINES, lineById, plantTrend } from "@/lib/mock-data";
import { IndianRupee, Zap, Boxes, Users, Factory, TrendingUp, ArrowRight } from "lucide-react";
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

  // Build cost tree
  const plantCosts = useMemo(() => PLANTS.map((p) => {
    const plantLines = LINES.filter((l) => l.plantId === p.id);
    const lines = plantLines.map((l) => {
      const machines = MACHINES.filter((m) => m.lineId === l.id);
      const machineRows = machines.map((m) => ({ machine: m, cost: machineCost(m.id) }));
      return { line: l, machines: machineRows, cost: aggregate(machineRows.map((mr) => mr.cost)) };
    });
    return { plant: p, lines, cost: aggregate(lines.map((ll) => ll.cost)) };
  }), []);

  if (loading) return <PageSkeleton kpis={5} rows={6} />;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold tracking-tight">Cost</h1>
        <PlantSelector value={plantId} onChange={setPlant} label="" />
      </div>

      {plantId
        ? <SinglePlantView plantId={plantId} lineId={lineId} setLine={setLine} plantCosts={plantCosts} />
        : <AllPlantsView plantCosts={plantCosts} setPlant={setPlant} />}
    </div>
  );
}

/* ────────────────────────── All Plants view ──────────────────────────── */

function AllPlantsView({
  plantCosts, setPlant,
}: {
  plantCosts: ReturnType<typeof useMemo<{ plant: typeof PLANTS[number]; lines: { line: typeof LINES[number]; machines: { machine: typeof MACHINES[number]; cost: CostBreakdown }[]; cost: CostBreakdown }[]; cost: CostBreakdown }[]>>;
  setPlant: (id: string | undefined) => void;
}) {
  const group = aggregate(plantCosts.map((p) => p.cost));
  const variance = variancePct(group.total, group.budget);
  const costPerUnit = group.units > 0 ? group.total / group.units : 0;
  const targetCpu = group.budget > 0 && group.units > 0 ? group.budget / group.units : 0;

  // 30-day cost trend per plant (₹ per day proxied as ₹ / 30 of MTD total)
  const totalTrend = useMemo(() => {
    const baseline: Record<string, number> = {};
    plantCosts.forEach((p) => { baseline[p.plant.id] = p.cost.total / 30; });
    return plantTrend(baseline, { days: 30, variance: 0.08, seed: 81, decimals: 0 });
  }, [plantCosts]);

  return (
    <>
      {/* Top KPIs — actual vs target with status tone */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Total Cost · MTD"
          value={fmtINR(group.total)}
          accent={varianceAccent(variance)}
          icon={<IndianRupee className="size-4" />}
          hint={`Budget ${fmtINR(group.budget)} · ${variance >= 0 ? "+" : ""}${variance.toFixed(1)}% vs plan`}
        />
        <KpiCard
          label="Energy Cost"
          value={fmtINR(group.energy)}
          accent={varianceAccent(variancePct(group.energy, group.budget * 0.16))}
          icon={<Zap className="size-4" />}
          hint={`Target ${fmtINR(group.budget * 0.16)}`}
        />
        <KpiCard
          label="Material Cost"
          value={fmtINR(group.material)}
          accent={varianceAccent(variancePct(group.material, group.budget * 0.58))}
          icon={<Boxes className="size-4" />}
          hint={`Target ${fmtINR(group.budget * 0.58)}`}
        />
        <KpiCard
          label="Labor Cost"
          value={fmtINR(group.labor)}
          accent={varianceAccent(variancePct(group.labor, group.budget * 0.18))}
          icon={<Users className="size-4" />}
          hint={`Target ${fmtINR(group.budget * 0.18)}`}
        />
        <KpiCard
          label="Cost / Unit"
          value={`₹${costPerUnit.toFixed(2)}`}
          accent={costPerUnit <= targetCpu * 1.02 ? "running" : costPerUnit <= targetCpu * 1.08 ? "warning" : "down"}
          icon={<TrendingUp className="size-4" />}
          hint={`Target ₹${targetCpu.toFixed(2)}`}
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
  plantCosts: ReturnType<typeof useMemo<{ plant: typeof PLANTS[number]; lines: { line: typeof LINES[number]; machines: { machine: typeof MACHINES[number]; cost: CostBreakdown }[]; cost: CostBreakdown }[]; cost: CostBreakdown }[]>>;
}) {
  const plant = plantCosts.find((p) => p.plant.id === plantId);
  if (!plant) return null;
  const scopeLines = lineId ? plant.lines.filter((l) => l.line.id === lineId) : plant.lines;
  const scope = aggregate(scopeLines.map((l) => l.cost));
  const variance = variancePct(scope.total, scope.budget);
  const cpu = scope.units > 0 ? scope.total / scope.units : 0;
  const targetCpu = scope.budget > 0 && scope.units > 0 ? scope.budget / scope.units : 0;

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
          hint={`Budget ${fmtINR(scope.budget)} · ${variance >= 0 ? "+" : ""}${variance.toFixed(1)}% vs plan`}
        />
        <KpiCard
          label="Energy"
          value={fmtINR(scope.energy)}
          accent={varianceAccent(variancePct(scope.energy, scope.budget * 0.16))}
          icon={<Zap className="size-4" />}
          hint={`Target ${fmtINR(scope.budget * 0.16)}`}
        />
        <KpiCard
          label="Material"
          value={fmtINR(scope.material)}
          accent={varianceAccent(variancePct(scope.material, scope.budget * 0.58))}
          icon={<Boxes className="size-4" />}
          hint={`Target ${fmtINR(scope.budget * 0.58)}`}
        />
        <KpiCard
          label="Labor"
          value={fmtINR(scope.labor)}
          accent={varianceAccent(variancePct(scope.labor, scope.budget * 0.18))}
          icon={<Users className="size-4" />}
          hint={`Target ${fmtINR(scope.budget * 0.18)}`}
        />
        <KpiCard
          label="Cost / Unit"
          value={`₹${cpu.toFixed(2)}`}
          accent={cpu <= targetCpu * 1.02 ? "running" : cpu <= targetCpu * 1.08 ? "warning" : "down"}
          icon={<TrendingUp className="size-4" />}
          hint={`Target ₹${targetCpu.toFixed(2)}`}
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
