import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect, useRef } from "react";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronRight, Zap, Package, AlertTriangle, Gauge, Droplet, Activity, Calendar } from "lucide-react";
import { PLANTS, LINES, MACHINES, lineById, plantById } from "@/lib/mock-data";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import { LineCarousel } from "@/components/LineCarousel";
import HighchartsReact from "highcharts-react-official";
import Highcharts from "highcharts";
import { applyChartTheme } from "@/lib/chartTheme";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine,
} from "recharts";
import { cn } from "@/lib/utils";

const maintenanceSearch = z.object({ plant: z.string().optional(), line: z.string().optional() });

export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Maintenance & EMS — FMCG MES" }] }),
  validateSearch: maintenanceSearch,
  component: MaintenancePage,
});

// ---------- Deterministic mock generator (SSR safe) ----------
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 0xffffffff;
}
const r = (seed: string, lo: number, hi: number) => lo + hash(seed) * (hi - lo);

type Kpi = {
  kwh: number;          // Total energy consumption
  production: number;   // units
  rejection: number;    // units
  wasted: number;       // kWh wasted (idle + rejection energy)
  sec: number;          // kWh / unit
  water: number;        // kL
  pf: number;           // power factor 0..1
};

function machineKpi(machineId: string): Kpi {
  const kwh = +r(machineId + "k", 80, 360).toFixed(0);
  const production = +r(machineId + "p", 8000, 62000).toFixed(0);
  const rejection = +r(machineId + "r", 50, 1200).toFixed(0);
  const wasted = +(kwh * r(machineId + "w", 0.04, 0.18)).toFixed(0);
  const sec = +(kwh * 1000 / production).toFixed(2);
  const water = +r(machineId + "wa", 0.4, 6.5).toFixed(2);
  const pf = +r(machineId + "pf", 0.55, 0.97).toFixed(2);
  return { kwh, production, rejection, wasted, sec, water, pf };
}

function aggregateKpi(kpis: Kpi[]): Kpi {
  if (!kpis.length) return { kwh: 0, production: 0, rejection: 0, wasted: 0, sec: 0, water: 0, pf: 0 };
  const kwh = kpis.reduce((s, k) => s + k.kwh, 0);
  const production = kpis.reduce((s, k) => s + k.production, 0);
  const rejection = kpis.reduce((s, k) => s + k.rejection, 0);
  const wasted = kpis.reduce((s, k) => s + k.wasted, 0);
  const water = +kpis.reduce((s, k) => s + k.water, 0).toFixed(2);
  const sec = production ? +(kwh * 1000 / production).toFixed(2) : 0;
  const pf = +(kpis.reduce((s, k) => s + k.pf * k.kwh, 0) / (kwh || 1)).toFixed(2);
  return { kwh, production, rejection, wasted, sec, water, pf };
}

// Build hierarchy
type Row = {
  id: string;
  level: 0 | 1 | 2;
  name: string;
  subtitle?: string;
  kpi: Kpi;
  children: Row[];
};

function buildTree(): Row[] {
  return PLANTS.map((p) => {
    const lines = LINES.filter((l) => l.plantId === p.id).map((l) => {
      const machines = MACHINES.filter((m) => m.lineId === l.id).map((m) => ({
        id: m.id, level: 2 as const, name: m.name, subtitle: m.type, kpi: machineKpi(m.id), children: [],
      }));
      return {
        id: l.id, level: 1 as const, name: l.name, subtitle: l.product,
        kpi: aggregateKpi(machines.map((c) => c.kpi)), children: machines,
      };
    });
    return {
      id: p.id, level: 0 as const, name: p.name, subtitle: p.location,
      kpi: aggregateKpi(lines.map((c) => c.kpi)), children: lines,
    };
  });
}

function MaintenancePage() {
  const loading = useInitialLoad(400);
  const [duration, setDuration] = useState("Current Month");
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/maintenance" });
  const plantId = search.plant && PLANTS.some((p) => p.id === search.plant) ? search.plant : undefined;
  const setPlant = (id: string | undefined) => navigate({ search: id ? { plant: id } : {} });

  const [lineId, setLineId] = useState<string | undefined>(
    search.line && LINES.some((l) => l.id === search.line && l.plantId === plantId) ? search.line : undefined,
  );

  const fullTree = useMemo(buildTree, []);
  const tree = useMemo(() => {
    if (!plantId) return fullTree;
    const plantNode = fullTree.find((p) => p.id === plantId);
    if (!plantNode) return [];
    if (!lineId) return [plantNode];
    // Filter the plant to only the selected line + recompute the plant-level KPI.
    const filteredChildren = plantNode.children.filter((l) => l.id === lineId);
    return [{
      ...plantNode,
      children: filteredChildren,
      kpi: aggregateKpi(filteredChildren.map((c) => c.kpi)),
    }];
  }, [fullTree, plantId, lineId]);

  // Clear line selection only when the plant *actually* changes, not on initial mount —
  // otherwise URL-supplied ?line= gets wiped right after we hydrate state from it.
  const prevPlantId = useRef(plantId);
  useEffect(() => {
    if (prevPlantId.current !== plantId) {
      setLineId(undefined);
      prevPlantId.current = plantId;
    }
  }, [plantId]);

  const [open, setOpen] = useState<Set<string>>(new Set(["P1"]));
  const [chartFor, setChartFor] = useState<string | null>(null);

  useEffect(() => { applyChartTheme(); }, []);

  useEffect(() => {
    if (plantId) setOpen((prev) => new Set(prev).add(plantId));
  }, [plantId]);

  const toggle = (id: string) =>
    setOpen((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const totals = useMemo(() => aggregateKpi(tree.map((p) => p.kpi)), [tree]);
  const totalKwhAll = totals.kwh || 1;

  // Per-line SEC map for the LineCarousel KPI badge
  const lineSecMap = useMemo(() => {
    const map: Record<string, number> = {};
    fullTree.forEach((p) => p.children.forEach((l) => { map[l.id] = l.kpi.sec; }));
    return map;
  }, [fullTree]);

  if (loading) return <PageSkeleton kpis={4} rows={6} />;

  return (
    <div className="p-6 space-y-4">
      {/* Row 1 — title + plant filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold tracking-tight">Maintenance & EMS</h1>
        {plantId && <span className="text-xs text-muted-foreground">{plantById(plantId)?.name}</span>}
        <PlantSelector value={plantId} onChange={setPlant} label="" />
      </div>

      <Tabs defaultValue="live">
        {/* Row 2 — tabs left, duration inline right */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <TabsList>
            <TabsTrigger value="live">Live</TabsTrigger>
            <TabsTrigger value="analysis">Analysis</TabsTrigger>
            <TabsTrigger value="recommend">Recommendations</TabsTrigger>
          </TabsList>
          <div className="inline-flex items-center gap-2 text-xs">
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger className="h-8 w-44 bg-primary/10 text-primary border-primary/20 font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Current Shift", "Today", "Current Week", "Current Month", "Last 30 Days", "Last 90 Days"].map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="font-mono text-muted-foreground inline-flex items-center gap-1.5">
              <Calendar className="size-3.5" /> 01 May — 15 May 2026
            </span>
          </div>
        </div>

        <TabsContent value="live" className="mt-4 space-y-4">
          {/* Line carousel — only when a plant is selected */}
          {plantId && (
            <LineCarousel
              plantId={plantId}
              value={lineId}
              onChange={setLineId}
              kpiFor={(l) => {
                const sec = lineSecMap[l.id] ?? 0;
                return {
                  label: "SEC · Wh/u",
                  value: sec.toFixed(1),
                  tone: sec < 10 ? "green" : sec < 20 ? "amber" : "red",
                };
              }}
            />
          )}

          {/* Top KPI cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Total Energy Consumption" value={totals.kwh.toLocaleString()} unit="kWh" delta={-42.5} icon={<Zap className="size-4" />} tone="primary" />
            <Stat label="Weighted Avg Power Factor" value={totals.pf.toFixed(2)} unit={`Target ≥ 0.95`} delta={4.5} icon={<Gauge className="size-4" />} tone="success" dot={totals.pf >= 0.95 ? "ok" : totals.pf >= 0.85 ? "warn" : "down"} />
            <Stat label="Total Production" value={totals.production.toLocaleString()} unit="units" delta={-24.7} icon={<Package className="size-4" />} tone="violet" />
            <Stat label="Specific Energy Consumption" value={(totals.kwh * 1000 / (totals.production || 1)).toFixed(2)} unit="Wh/Unit" delta={20.7} icon={<Activity className="size-4" />} tone="warning" />
          </div>

          {/* All-plants comparison (only when no plant filter) */}
          {!plantId && <PlantComparisonStrip tree={fullTree} onPick={setPlant} />}

          {/* Hierarchy table */}
          <Card className="bg-surface">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold">
                  {lineId ? "Machines" : plantId ? "Lines → Machines" : "Plants → Lines → Machines"}
                </div>
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">Avg PF</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-down" /> &lt; 0.85</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-warning" /> 0.85 – 0.95</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-running" /> &gt; 0.95</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[1100px]">
                  <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium pl-2 w-[24%]">Name</th>
                      <th className="text-right py-2 font-medium">Total Energy (kWh)</th>
                      <th className="text-right py-2 font-medium">Production</th>
                      <th className="text-right py-2 font-medium">Rejection</th>
                      <th className="text-right py-2 font-medium">Energy Wasted (kWh)</th>
                      <th className="text-center py-2 font-medium">Avg PF</th>
                      <th className="text-right py-2 font-medium">SEC (Wh/Unit)</th>
                      <th className="text-right py-2 font-medium">Water (kL)</th>
                      <th className="text-right py-2 font-medium pr-2">Energy Contrib. %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // Skip the levels the user already filtered via the carousels.
                      // - Line picked: show machines directly (depth = 2 → render at depth 0)
                      // - Plant picked: show the plant's lines (depth = 1 → render at depth 0)
                      // - All Plants: full 3-level tree
                      const rowsToRender =
                        lineId && tree[0]?.children[0]
                          ? tree[0].children[0].children
                          : plantId && tree[0]
                            ? tree[0].children
                            : tree;
                      const levelOffset = lineId ? -2 : plantId ? -1 : 0;
                      const denomKwh =
                        lineId && tree[0]?.children[0]
                          ? tree[0].children[0].kpi.kwh || 1
                          : plantId && tree[0]
                            ? tree[0].kpi.kwh || 1
                            : totalKwhAll;
                      return rowsToRender.map((row) => (
                        <RowGroup
                          key={row.id}
                          row={row}
                          levelOffset={levelOffset}
                          open={open}
                          toggle={toggle}
                          chartFor={chartFor}
                          setChartFor={setChartFor}
                          totalKwhAll={denomKwh}
                        />
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="mt-4 space-y-4">
          <MaintenanceAnalysisTab plantId={plantId} tree={plantId && tree[0] ? tree[0].children : tree} />
        </TabsContent>

        <TabsContent value="recommend" className="mt-4 space-y-4">
          <MaintenanceRecommendationsTab plantId={plantId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ---------- All-plants comparison strip ----------
function PlantComparisonStrip({ tree, onPick }: { tree: Row[]; onPick: (id: string) => void }) {
  const rows = tree.map((p) => ({
    plant: p,
    sec: p.kpi.production ? +(p.kpi.kwh * 1000 / p.kpi.production).toFixed(1) : 0,
    kwh: p.kpi.kwh,
    production: p.kpi.production,
    wasted: p.kpi.wasted,
    pf: p.kpi.pf,
    water: p.kpi.water,
  }));
  const avgSEC = rows.reduce((s, r) => s + r.sec, 0) / rows.length;
  const sorted = [...rows].sort((a, b) => a.sec - b.sec);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const chartOptions: Highcharts.Options = {
    chart: { type: "bar", backgroundColor: "transparent", height: 220 },
    title: { text: undefined },
    xAxis: {
      categories: rows.map((r) => r.plant.name.replace(" Plant", "")),
      labels: { style: { fontSize: "11px" } },
    },
    yAxis: {
      title: { text: "Wh / unit", style: { fontSize: "10px" } },
      labels: { style: { fontSize: "10px" } },
      plotLines: [{ value: avgSEC, color: "#888", dashStyle: "Dash", width: 1, label: { text: `avg ${avgSEC.toFixed(1)}`, style: { fontSize: "9px" } } }],
    },
    legend: { enabled: false },
    tooltip: { pointFormat: "<b>{point.y:.1f} Wh/unit</b><br/><span style=\"font-size:9px;color:#888\">click to drill in</span>" },
    plotOptions: {
      bar: {
        borderRadius: 3,
        cursor: "pointer",
        dataLabels: { enabled: true, format: "{y:.0f}", style: { fontSize: "10px" } },
        point: {
          events: {
            click: function () {
              const pid = (this as Highcharts.Point & { custom?: { plantId?: string } }).custom?.plantId;
              if (pid) onPick(pid);
            },
          },
        },
      },
    },
    series: [{
      type: "bar",
      name: "SEC",
      data: rows.map((r) => ({
        y: r.sec,
        color: r.sec <= avgSEC - 50 ? "#10b981" : r.sec >= avgSEC + 50 ? "#ef4444" : "#3b82f6",
        custom: { plantId: r.plant.id },
      })),
    }],
    credits: { enabled: false },
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card className="bg-surface lg:col-span-2">
        <CardContent className="pt-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium">Specific Energy Consumption · by Plant</div>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">lower = better</span>
          </div>
          <HighchartsReact highcharts={Highcharts} options={chartOptions} />
        </CardContent>
      </Card>
      <div className="space-y-3">
        <Card className="bg-surface">
          <CardContent className="pt-4">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Most Efficient</div>
            <button onClick={() => onPick(best.plant.id)} className="text-left w-full">
              <div className="text-base font-semibold mt-1 hover:text-primary transition">{best.plant.name}</div>
              <div className="num text-2xl font-semibold text-status-running mt-1">{best.sec.toFixed(0)}</div>
              <div className="text-[10px] uppercase tracking-wider text-status-running">Wh/unit · PF {best.pf.toFixed(2)}</div>
            </button>
          </CardContent>
        </Card>
        <Card className="bg-surface">
          <CardContent className="pt-4">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Most Energy-Hungry</div>
            <button onClick={() => onPick(worst.plant.id)} className="text-left w-full">
              <div className="text-base font-semibold mt-1 hover:text-primary transition">{worst.plant.name}</div>
              <div className="num text-2xl font-semibold text-status-warning mt-1">{worst.sec.toFixed(0)}</div>
              <div className="text-[10px] uppercase tracking-wider text-status-warning">Wh/unit · {worst.wasted.toLocaleString()} kWh wasted</div>
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---------- Recursive row renderer ----------
function RowGroup({
  row, open, toggle, chartFor, setChartFor, totalKwhAll, levelOffset = 0,
}: {
  row: Row;
  open: Set<string>;
  toggle: (id: string) => void;
  chartFor: string | null;
  setChartFor: (id: string | null) => void;
  totalKwhAll: number;
  levelOffset?: number;
}) {
  const navigate = useNavigate();
  const isOpen = open.has(row.id);
  const showChart = chartFor === row.id;
  const effLevel = Math.max(0, row.level + levelOffset);
  const indent = effLevel === 0 ? 0 : effLevel === 1 ? 24 : 48;
  const bg = effLevel === 0 ? "bg-surface-elevated/40 font-semibold" : effLevel === 1 ? "bg-surface/40" : "";
  const hasChildren = row.children.length > 0;
  const isMachine = row.level === 2;

  // For machine rows, click anywhere on the row drills to the Rejection logger
  // with that plant + line + machine preselected.
  const machineDrill = (() => {
    if (!isMachine) return null;
    const m = MACHINES.find((mm) => mm.id === row.id);
    if (!m) return null;
    const l = LINES.find((ll) => ll.id === m.lineId);
    if (!l) return null;
    return { plant: l.plantId, line: l.id, machine: m.id };
  })();

  return (
    <>
      <tr
        onClick={machineDrill ? () => navigate({ to: "/rejection", search: machineDrill }) : undefined}
        title={machineDrill ? `Log rejection · ${row.name}` : undefined}
        className={cn(
          "border-b border-border/50 transition-colors",
          bg,
          machineDrill ? "hover:bg-primary/10 cursor-pointer" : "hover:bg-muted/30",
        )}
      >
        <td className="py-2.5 pl-2">
          <div className="flex items-center gap-2" style={{ paddingLeft: indent }}>
            {hasChildren ? (
              <button
                onClick={(e) => { e.stopPropagation(); toggle(row.id); }}
                className="rounded hover:bg-muted p-0.5 transition-colors"
                aria-label="Toggle"
              >
                <ChevronRight className={`size-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
              </button>
            ) : (
              <span className="w-5" />
            )}
            {row.level === 1 ? (
              <Link
                to="/bpr"
                search={{ plant: LINES.find((l) => l.id === row.id)?.plantId, line: row.id }}
                title={`Open BPR Timeline · ${row.name}`}
                onClick={(e) => e.stopPropagation()}
                className="text-left hover:text-primary transition-colors"
              >
                <div className="leading-tight">{row.name}</div>
                {row.subtitle && <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-normal">{row.subtitle}</div>}
              </Link>
            ) : isMachine ? (
              <div className="flex items-center gap-1.5 text-left hover:text-primary transition-colors">
                <div>
                  <div className="leading-tight">{row.name}</div>
                  {row.subtitle && <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-normal">{row.subtitle}</div>}
                </div>
                <ChevronRight className="size-3 text-muted-foreground/70" />
              </div>
            ) : (
              <button
                onClick={(e) => { e.stopPropagation(); setChartFor(showChart ? null : row.id); }}
                className={`text-left ${showChart ? "text-primary" : "hover:text-primary"} transition-colors`}
              >
                <div className="leading-tight">{row.name}</div>
                {row.subtitle && <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-normal">{row.subtitle}</div>}
              </button>
            )}
          </div>
        </td>
        <td className="py-2.5 text-right num">{row.kpi.kwh.toLocaleString()}</td>
        <td className="py-2.5 text-right num">{row.kpi.production.toLocaleString()}</td>
        <td className="py-2.5 text-right num text-status-down">{row.kpi.rejection.toLocaleString()}</td>
        <td className="py-2.5 text-right num text-status-warning">{row.kpi.wasted.toLocaleString()}</td>
        <td className="py-2.5 text-center"><PfPill v={row.kpi.pf} /></td>
        <td className="py-2.5 text-right num">{row.kpi.sec.toFixed(2)}</td>
        <td className="py-2.5 text-right num">{row.kpi.water.toFixed(2)}</td>
        <td className="py-2.5 text-right num pr-2">
          <ContribCell pct={(row.kpi.kwh / totalKwhAll) * 100} />
        </td>
      </tr>

      {showChart && (
        <tr>
          <td colSpan={9} className="bg-muted/20 p-4 border-b border-border/50">
            <ExpansionChart row={row} />
          </td>
        </tr>
      )}

      {isOpen && row.children.map((child) => (
        <RowGroup
          key={child.id}
          row={child}
          levelOffset={levelOffset}
          open={open}
          toggle={toggle}
          chartFor={chartFor}
          setChartFor={setChartFor}
          totalKwhAll={totalKwhAll}
        />
      ))}
    </>
  );
}

// ---------- Cells ----------
function PfPill({ v }: { v: number }) {
  const tone = v >= 0.95 ? "bg-status-running/15 text-status-running" : v >= 0.85 ? "bg-status-warning/15 text-status-warning" : "bg-status-down/15 text-status-down";
  return <span className={`inline-flex items-center justify-center min-w-[48px] px-2 py-0.5 rounded-md text-xs font-semibold num ${tone}`}>{v.toFixed(2)}</span>;
}

function ContribCell({ pct }: { pct: number }) {
  return (
    <div className="inline-flex items-center gap-2 justify-end w-full">
      <div className="flex-1 max-w-[80px] h-1.5 bg-muted rounded-full overflow-hidden">
        <div className="h-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="num text-xs w-12 text-right">{pct.toFixed(1)}%</span>
    </div>
  );
}

function Stat({
  label, value, unit, delta, icon, tone, dot,
}: {
  label: string; value: string; unit?: string; delta?: number;
  icon: React.ReactNode; tone: "primary" | "success" | "violet" | "warning";
  dot?: "ok" | "warn" | "down";
}) {
  const toneBg = { primary: "bg-primary text-primary-foreground", success: "bg-status-running text-white", violet: "bg-violet-500 text-white", warning: "bg-status-warning text-white" }[tone];
  const dotColor = dot === "ok" ? "bg-status-running" : dot === "warn" ? "bg-status-warning" : dot === "down" ? "bg-status-down" : "";
  return (
    <Card className="bg-surface">
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
          <span className={`size-9 rounded-lg inline-flex items-center justify-center ${toneBg}`}>{icon}</span>
        </div>
        <div className="flex items-baseline gap-2 mt-2">
          <div className="num text-3xl font-semibold tracking-tight">{value}</div>
          {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
          {dot && <span className={`size-2 rounded-full ${dotColor} ml-1`} />}
        </div>
        {delta !== undefined && (
          <div className={`mt-2 text-xs num ${delta >= 0 ? "text-status-running" : "text-status-down"}`}>
            {delta >= 0 ? "↑" : "↓"} {Math.abs(delta).toFixed(1)}% <span className="text-muted-foreground">vs prev</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Expansion chart ----------
const MODULES = [
  { v: "energy", label: "Energy Consumption" },
  { v: "sec", label: "Specific Energy Consumption" },
  { v: "production", label: "Production QTY" },
  { v: "runhrs", label: "Run Hrs vs Energy Consumption" },
  { v: "timeseries", label: "Time Series Data" },
];

function ExpansionChart({ row }: { row: Row }) {
  const [moduleKey, setModuleKey] = useState("energy");
  const [periodicity, setPeriodicity] = useState("Daily");
  const chartRef = useRef<HighchartsReact.RefObject>(null);

  const days = 14;
  const labels = Array.from({ length: days }, (_, i) => `${String(i + 1).padStart(2, "0")} May`);

  const seedKey = row.id + moduleKey;
  const series = useMemo(() => {
    if (moduleKey === "runhrs") {
      const hrs = labels.map((_, i) => +r(seedKey + "h" + i, 4, 22).toFixed(1));
      const energy = labels.map((_, i) => +r(seedKey + "e" + i, 60, 200).toFixed(1));
      return [
        { type: "column" as const, name: "Run Hrs", yAxis: 0, data: hrs, color: "#0d9488" },
        { type: "spline" as const, name: "Energy (kWh)", yAxis: 1, data: energy, color: "#f59e0b" },
      ];
    }
    if (moduleKey === "timeseries") {
      const pts = Array.from({ length: 48 }, (_, i) => +r(seedKey + i, 60, 180).toFixed(1));
      return [{ type: "areaspline" as const, name: "Power (kW)", data: pts, color: "#0ea5e9", fillOpacity: 0.25 }];
    }
    const dataMap: Record<string, [string, string, number, number]> = {
      energy:     ["Energy", "kWh", 60, 160],
      sec:        ["SEC", "Wh/Unit", 8, 60],
      production: ["Production", "Units", 1500, 5500],
    };
    const [name, unit, lo, hi] = dataMap[moduleKey];
    const data = labels.map((_, i) => {
      // Deterministic dip on day 3 + 10 to mirror the screenshot
      let v = +r(seedKey + i, lo, hi).toFixed(1);
      if (i === 2) v = +(v * 0.08).toFixed(1);
      if (i === 9) v = +(v * 0.05).toFixed(1);
      return v;
    });
    return [{ type: "column" as const, name: `${name} (${unit})`, data, color: "#1d4ed8" }];
  }, [moduleKey, seedKey]);

  const isDual = moduleKey === "runhrs";
  const options: Highcharts.Options = {
    chart: { height: 320, zooming: { type: "x" } },
    title: {
      text: `${MODULES.find((m) => m.v === moduleKey)?.label} — ${row.level === 2 ? "Trend" : row.level === 1 ? "Line — Machine Wise" : "Plant — Line Wise"}`,
      style: { fontSize: "13px", fontWeight: "600" },
    },
    subtitle: { text: "Drag to zoom · Shift+drag to pan · Click Reset Zoom to restore", style: { fontSize: "10px" } },
    xAxis: { categories: labels, crosshair: true },
    yAxis: isDual
      ? [
          { title: { text: "Run Hrs" } },
          { title: { text: "kWh" }, opposite: true },
        ]
      : { title: { text: moduleKey === "sec" ? "Wh/Unit" : moduleKey === "production" ? "Units" : "kWh" } },
    legend: { enabled: isDual },
    plotOptions: {
      column: {
        borderRadius: 3,
        dataLabels: {
          enabled: true,
          style: { fontSize: "10px", fontWeight: "600", textOutline: "none", color: "#fff" },
          backgroundColor: "rgba(15,23,42,0.85)",
          padding: 3,
          borderRadius: 4,
          y: 14,
        },
      },
    },
    tooltip: { shared: true },
    credits: { enabled: false },
    series,
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Module">
          <Select value={moduleKey} onValueChange={setModuleKey}>
            <SelectTrigger className="h-9 w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MODULES.map((m) => <SelectItem key={m.v} value={m.v}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Product">
          <Select defaultValue="all"><SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label="Product Capacity">
          <Select defaultValue="all"><SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem></SelectContent>
          </Select>
        </Field>
        <div className="ml-auto flex items-end gap-3">
          <span className="text-sm text-muted-foreground pb-2">Duration:</span>
          <span className="text-xs font-mono pb-2 inline-flex items-center gap-2 text-muted-foreground"><Calendar className="size-3.5" /> 01 May — 15 May 2026</span>
          <Field label="Periodicity">
            <Select value={periodicity} onValueChange={setPeriodicity}>
              <SelectTrigger className="h-9 w-32"><SelectValue /></SelectTrigger>
              <SelectContent>{["Hourly", "Daily", "Weekly", "Monthly"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
      </div>

      <Card className="bg-surface">
        <CardContent className="pt-4">
          <HighchartsReact highcharts={Highcharts} options={options} ref={chartRef} />
          <div className="flex justify-end mt-2">
            <Button size="sm" variant="outline" onClick={() => chartRef.current?.chart?.zoomOut()}>Reset Zoom</Button>
          </div>
        </CardContent>
      </Card>

      {/* Children quick summary when drilling into Plant or Line */}
      {row.children.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {row.children.map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-surface p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{c.name}</div>
              <div className="num text-lg font-semibold mt-1">{c.kpi.kwh.toLocaleString()} <span className="text-[10px] text-muted-foreground">kWh</span></div>
              <div className="text-[11px] text-muted-foreground num mt-0.5">SEC {c.kpi.sec.toFixed(1)} · PF {c.kpi.pf.toFixed(2)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-primary/10 text-primary px-1.5 py-0.5 rounded w-fit font-medium">{label}</span>
      {children}
    </div>
  );
}

// satisfy unused import warning if any
void lineById; void Droplet; void AlertTriangle;

/* ─────────────────────────── Analysis tab ─────────────────────────────── */

function MaintenanceAnalysisTab({ plantId, tree }: { plantId?: string; tree: Row[] }) {
  const scope = plantId ? plantById(plantId)?.name : "All Plants";

  // Top energy consumers (flatten tree down to machines if drilled into plant, else lines)
  const consumers = (plantId
    ? tree.flatMap((line) => line.children.map((m) => ({ name: `${line.name} · ${m.name}`, kwh: m.kpi.kwh })))
    : tree.flatMap((p) => p.children.map((l) => ({ name: `${p.name.replace(" Plant", "")} · ${l.name}`, kwh: l.kpi.kwh })))
  ).sort((a, b) => b.kwh - a.kwh).slice(0, 10);

  // 30-day peak demand trend
  const peakTrend = Array.from({ length: 30 }, (_, i) => ({
    day: `D-${29 - i}`,
    peak: 720 + Math.round(Math.sin(i / 3) * 35 + Math.cos(i / 5) * 20 + (plantId ? plantId.charCodeAt(1) * 2 : 0)),
  }));
  const contractLimit = 820;

  // Utility split (HVAC / Compressed Air / Boiler / Production / Lighting)
  const utilities = [
    { name: "HVAC",            pct: plantId ? 27 : 24, color: "#00AAFF" },
    { name: "Compressed Air",  pct: plantId ? 21 : 23, color: "#F1893F" },
    { name: "Boiler / Steam",  pct: plantId ? 18 : 19, color: "#3CC2C0" },
    { name: "Production line", pct: plantId ? 26 : 28, color: "#40BEFF" },
    { name: "Lighting · Misc", pct: plantId ? 8  : 6,  color: "#9F7BE0" },
  ];

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 Energy Consumers · {scope}</CardTitle></CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={consumers} layout="vertical" margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} width={170} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }} formatter={(v: number) => `${v.toLocaleString()} kWh`} />
                  <Bar dataKey="kwh" fill="var(--chart-fill-amber)" radius={[0, 3, 3, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Peak Demand · 30 days</CardTitle></CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}`} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }} formatter={(v: number) => `${v} kVA`} />
                  <ReferenceLine y={contractLimit} stroke="var(--status-down)" strokeDasharray="3 3" label={{ value: `contract limit ${contractLimit}`, fontSize: 9, fill: "var(--status-down)", position: "right" }} />
                  <Bar dataKey="peak" fill="var(--chart-fill-amber)" radius={[3, 3, 0, 0]} barSize={8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Utility Consumption Split · {scope}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {utilities.map((u) => (
            <div key={u.name} className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-36">{u.name}</span>
              <div className="flex-1 h-2.5 rounded bg-muted overflow-hidden">
                <div className="h-full" style={{ width: `${u.pct}%`, background: u.color }} />
              </div>
              <span className="text-xs num font-medium w-9 text-right">{u.pct}%</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}

/* ─────────────────────────── Recommendations tab ──────────────────────── */

function MaintenanceRecommendationsTab({ plantId }: { plantId?: string }) {
  const groupRecs = [
    { priority: "high", title: "Compressed air leak audit · group-wide",       body: "Avg baseline drift +9%/14d across plants · estimated 80+ leaks", impact: "410",   unit: "MWh/yr" },
    { priority: "high", title: "PM overdue · 6 critical machines",             body: "Vacuum pump · 2 carbonators · 3 mills past PM date by 15+ days",  impact: "—",     unit: "" },
    { priority: "med",  title: "Boiler O₂ trim · combustion tuning",           body: "Flue O₂ averaging 6.2% vs 3–4% target · Pune + Indore + Mumbai",  impact: "180",   unit: "MWh/yr" },
    { priority: "med",  title: "Power factor correction · Mumbai · Nashik",    body: "PF dipping to 0.86 in evening peaks · penalty exposure ₹42k/mo",  impact: "₹5.0L", unit: "/yr"    },
    { priority: "med",  title: "VFD retrofit · 14 fixed-speed motors",         body: "Identified across blowers and pumps · payback 1.8–2.4 yr",        impact: "560",   unit: "MWh/yr" },
    { priority: "low",  title: "LED retrofit · remaining packaging halls",     body: "Last 4 MH bays · payback 1.4 yr each",                            impact: "88",    unit: "MWh/yr" },
  ] as const;
  const plantRecs = [
    { priority: "high", title: "Sachet packer M20 · long-overdue PM",          body: "Open downtime 95 min · bearing replacement scheduled but unstarted", impact: "—",  unit: "" },
    { priority: "high", title: "Compressed air leak survey · utility room",    body: "Pressure baseline drift +9% over 14d · estimated 18 leaks",          impact: "82", unit: "MWh/yr" },
    { priority: "med",  title: "Pump capper M47 · spare parts kit",            body: "Repeated changeover delays · stock kit at plant",                    impact: "—",  unit: "" },
    { priority: "med",  title: "Cooling tower fill replacement",               body: "Approach temp +2°C above baseline · 14% efficiency loss",            impact: "44", unit: "MWh/yr" },
    { priority: "low",  title: "Insulation survey · steam header",             body: "IR scan identified 7 cold patches · payback 8 months",               impact: "22", unit: "MWh/yr" },
  ] as const;
  const recs = plantId ? plantRecs : groupRecs;

  return (
    <Card className="bg-surface">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">
          Top Maintenance & Energy Recommendations · {plantId ? plantById(plantId)?.name : "All Plants"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {recs.map((r, i) => (
          <div key={i} className="flex items-start gap-3 rounded-md border border-border bg-card p-3">
            <Badge variant="outline" className={cn(
              "shrink-0 text-[10px] uppercase tracking-wider",
              r.priority === "high" ? "bg-status-down/15 text-status-down border-status-down/40"
              : r.priority === "med" ? "bg-status-warning/15 text-status-warning border-status-warning/40"
              : "bg-status-running/15 text-status-running border-status-running/40",
            )}>{r.priority}</Badge>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium leading-tight">{r.title}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{r.body}</div>
            </div>
            {r.impact !== "—" && (
              <div className="text-right shrink-0">
                <div className="num text-sm font-semibold text-status-running">{r.impact}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{r.unit}</div>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
