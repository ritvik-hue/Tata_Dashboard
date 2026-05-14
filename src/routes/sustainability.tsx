import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/KpiCard";
import {
  PLANTS, LINES,
  SUSTAINABILITY_BY_PLANT, plantById,
} from "@/lib/mock-data";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area, ReferenceLine,
} from "recharts";
import {
  Leaf, Zap, Droplet, Recycle, FileCheck, CalendarClock, TrendingUp,
} from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import { cn } from "@/lib/utils";

const search = z.object({ plant: z.string().optional() });
export const Route = createFileRoute("/sustainability")({
  head: () => ({ meta: [{ title: "Sustainability — FMCG MES" }] }),
  validateSearch: search,
  component: SustainabilityPage,
});

function statusFor(v: number, thresholds: { red: (v: number) => boolean; amber: (v: number) => boolean }) {
  return thresholds.red(v) ? "red" : thresholds.amber(v) ? "amber" : "green";
}

// Sharp colors for table-cell text.
const STATUS_TOKEN = {
  red:   "var(--status-down)",
  amber: "var(--status-warning)",
  green: "var(--status-running)",
} as const;
// Softer fills for large coloured areas.
const FILL_TOKEN = {
  red:   "var(--chart-fill-red)",
  amber: "var(--chart-fill-amber)",
  green: "var(--chart-fill-green)",
} as const;

function SustainabilityPage() {
  const loading = useInitialLoad(400);
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/sustainability" });
  const plantId = s.plant && PLANTS.some((p) => p.id === s.plant) ? s.plant : undefined;
  const setPlant = (id: string | undefined) => navigate({ search: id ? { plant: id } : {} });
  const plant = plantId ? plantById(plantId) : undefined;

  if (loading) return <PageSkeleton kpis={4} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold tracking-tight">Sustainability</h1>
        {plant && <span className="text-xs text-muted-foreground">{plant.name}</span>}
        <PlantSelector value={plantId} onChange={setPlant} label="" />
      </div>
      {plantId ? <SinglePlantView plantId={plantId} /> : <AllPlantsView onPickPlant={setPlant} />}
    </div>
  );
}

/* ───────────────────────── All Plants (group) view ──────────────────────── */

function AllPlantsView({ onPickPlant }: { onPickPlant: (id: string) => void }) {
  const rows = useMemo(
    () =>
      PLANTS.map((p) => {
        const k = SUSTAINABILITY_BY_PLANT[p.id];
        return {
          plant: p,
          ...k,
          carbonStatus: statusFor(k.carbon, { red: (v) => v > 0.22, amber: (v) => v > 0.19 }),
          waterStatus:  statusFor(k.water,  { red: (v) => v > 3.0,  amber: (v) => v > 2.5  }),
          wasteStatus:  statusFor(k.wasteDiv, { red: (v) => v < 92, amber: (v) => v < 96 }),
          renewStatus:  statusFor(k.renewable, { red: (v) => v < 30, amber: (v) => v < 40 }),
        };
      }),
    [],
  );

  // Volume-weighted aggregates (equal weight here — adjust when production volumes available)
  const groupCarbon = +(rows.reduce((s, r) => s + r.carbon, 0) / rows.length).toFixed(2);
  const groupRenewable = +(rows.reduce((s, r) => s + r.renewable, 0) / rows.length).toFixed(0);
  const groupWater = +(rows.reduce((s, r) => s + r.water, 0) / rows.length).toFixed(2);
  const groupWaste = +(rows.reduce((s, r) => s + r.wasteDiv, 0) / rows.length).toFixed(1);

  // 12-month group trend (synthesized declining curve)
  const trend = Array.from({ length: 12 }, (_, i) => {
    const month = new Date(2025, 5 + i, 1).toLocaleString("default", { month: "short" });
    const base = 0.22 - i * 0.004;
    return {
      month,
      Actual: +(base + Math.sin(i / 2) * 0.005).toFixed(3),
      SBTi:   +(0.22 - i * 0.0042).toFixed(3),
    };
  });

  const carbonChart = [...rows]
    .sort((a, b) => a.carbon - b.carbon)
    .map((r) => ({ id: r.plant.id, code: r.plant.name.replace(" Plant", ""), value: r.carbon, status: r.carbonStatus }));

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          label="Carbon Intensity"
          value={groupCarbon.toString()}
          unit="tCO₂e/t"
          accent="primary"
          icon={<Leaf className="size-4" />}
          hint="↓ 8% YoY · target -30% by 2030"
        />
        <KpiCard
          label="Renewable Share"
          value={`${groupRenewable}%`}
          accent={groupRenewable >= 50 ? "running" : "warning"}
          icon={<Zap className="size-4" />}
          hint="target ≥50% by 2027"
        />
        <KpiCard
          label="Water Intensity"
          value={groupWater.toString()}
          unit="L/L"
          accent="warning"
          icon={<Droplet className="size-4" />}
          hint="industry decile <2.5"
        />
        <KpiCard
          label="Waste Diversion"
          value={`${groupWaste}%`}
          accent={groupWaste >= 95 ? "running" : "warning"}
          icon={<Recycle className="size-4" />}
          hint="target ≥98%"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Plant ranking */}
        <Card className="lg:col-span-2 bg-surface">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Carbon Intensity · Plant Ranking</CardTitle>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Avg {groupCarbon} tCO₂e/t
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={carbonChart} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tickFormatter={(v) => v.toFixed(2)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                    formatter={(v: number) => `${v.toFixed(3)} tCO₂e/t`}
                  />
                  <ReferenceLine y={groupCarbon} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
                  <Bar
                    dataKey="value"
                    radius={[4, 4, 0, 0]}
                    barSize={28}
                    cursor="pointer"
                    onClick={(d: { id?: string }) => d?.id && onPickPlant(d.id)}
                  >
                    {carbonChart.map((d, i) => <Cell key={i} fill={FILL_TOKEN[d.status as keyof typeof FILL_TOKEN]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Disclosure status */}
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Disclosure & Targets</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <DisclosureRow icon={<FileCheck className="size-3.5" />} label="BRSR readiness" value="84%" sub="9 principles · 7 complete" status="amber" />
            <DisclosureRow icon={<FileCheck className="size-3.5" />} label="CDP score" value="B+" sub="↑ from B last year" status="green" />
            <DisclosureRow icon={<CalendarClock className="size-3.5" />} label="Next filing" value="42 days" sub="BRSR · 2026-06-25" status="amber" />
            <DisclosureRow icon={<FileCheck className="size-3.5" />} label="Scope 3 coverage" value="62%" sub="target ≥80% spend" status="amber" />
            <DisclosureRow icon={<FileCheck className="size-3.5" />} label="EPR plastic recovery" value="100%" sub="statutory · audited" status="green" />
          </CardContent>
        </Card>
      </div>

      {/* 12-month trend */}
      <Card className="bg-surface">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Emissions Trend · 12 months</CardTitle>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">vs SBTi pathway</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gCarbon" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tickFormatter={(v) => v.toFixed(2)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} domain={[0.14, 0.24]} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                  formatter={(v: number) => `${v.toFixed(3)} tCO₂e/t`}
                />
                <Area type="monotone" dataKey="Actual" stroke="var(--primary)" strokeWidth={2} fill="url(#gCarbon)" />
                <Area type="monotone" dataKey="SBTi" stroke="var(--status-warning)" strokeWidth={1.5} strokeDasharray="4 4" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Plants table + projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Plants · drill down</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border">
                  <th className="text-left font-medium py-2 pr-3">Plant</th>
                  <th className="text-right font-medium py-2 pr-3">Carbon</th>
                  <th className="text-right font-medium py-2 pr-3">Energy</th>
                  <th className="text-right font-medium py-2 pr-3">Water</th>
                  <th className="text-right font-medium py-2 pr-3">Waste %</th>
                  <th className="text-right font-medium py-2 pr-3">RE %</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.plant.id}
                    onClick={() => onPickPlant(r.plant.id)}
                    className="border-b border-border last:border-0 hover:bg-sidebar-accent/40 cursor-pointer transition"
                  >
                    <td className="py-3 pr-3 font-medium">{r.plant.name}</td>
                    <td className="py-3 pr-3 text-right num" style={{ color: STATUS_TOKEN[r.carbonStatus as keyof typeof STATUS_TOKEN] }}>
                      {r.carbon.toFixed(2)}
                    </td>
                    <td className="py-3 pr-3 text-right num text-muted-foreground">{r.energy.toFixed(2)}</td>
                    <td className="py-3 pr-3 text-right num" style={{ color: STATUS_TOKEN[r.waterStatus as keyof typeof STATUS_TOKEN] }}>
                      {r.water.toFixed(1)}
                    </td>
                    <td className="py-3 pr-3 text-right num" style={{ color: STATUS_TOKEN[r.wasteStatus as keyof typeof STATUS_TOKEN] }}>
                      {r.wasteDiv.toFixed(1)}
                    </td>
                    <td className="py-3 pr-3 text-right num" style={{ color: STATUS_TOKEN[r.renewStatus as keyof typeof STATUS_TOKEN] }}>
                      {r.renewable}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Capex Projects · in flight</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {GROUP_PROJECTS.map((p, i) => (
              <div key={i} className="flex items-center justify-between rounded-md border border-border bg-card p-3">
                <div>
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground">{p.plant} · {p.stage} · payback {p.payback}</div>
                </div>
                <div className="text-right">
                  <div className="num text-sm font-semibold text-status-running">{p.savings}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{p.unit}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function DisclosureRow({ icon, label, value, sub, status }: { icon: React.ReactNode; label: string; value: string; sub: string; status: "green" | "amber" | "red" }) {
  const cls = status === "red" ? "text-status-down" : status === "amber" ? "text-status-warning" : "text-status-running";
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className={cn("shrink-0", cls)}>{icon}</span>
        <div className="min-w-0">
          <div className="text-sm leading-tight">{label}</div>
          <div className="text-[10px] text-muted-foreground truncate">{sub}</div>
        </div>
      </div>
      <div className={cn("num text-sm font-semibold", cls)}>{value}</div>
    </div>
  );
}

const GROUP_PROJECTS = [
  { name: "Solar PV · Pune phase 2 · 2 MWp",     plant: "Pune",      stage: "Commissioning", payback: "3.8 yr", savings: "1,240",  unit: "MWh/yr" },
  { name: "Heat recovery · Indore tunnel oven",  plant: "Indore",    stage: "Approved",      payback: "2.4 yr", savings: "680",    unit: "MWh/yr" },
  { name: "ETP upgrade · Bangalore",             plant: "Bangalore", stage: "Construction",  payback: "4.1 yr", savings: "18 kL",  unit: "kL/day"  },
  { name: "VFD retrofit · Mumbai blender",       plant: "Mumbai",    stage: "Planned",       payback: "1.8 yr", savings: "220",    unit: "MWh/yr" },
  { name: "PPA · Nashik · 12 MW solar",          plant: "Nashik",    stage: "Proposed",      payback: "5.5 yr", savings: "16,800", unit: "MWh/yr" },
];

/* ───────────────────────── Single plant view ────────────────────────────── */

function SinglePlantView({ plantId }: { plantId: string }) {
  const k = SUSTAINABILITY_BY_PLANT[plantId];
  const lines = LINES.filter((l) => l.plantId === plantId);
  const navigate = useNavigate();
  const drillToLine = (lineId: string) => navigate({ to: "/bpr", search: { plant: plantId, line: lineId } });

  // 30-day daily trend
  const trend = Array.from({ length: 30 }, (_, i) => ({
    day: `D-${29 - i}`,
    Energy: +(k.energy + Math.sin(i / 3) * 0.04 + (Math.cos(i / 5) * 0.02)).toFixed(3),
    Water:  +(k.water  + Math.cos(i / 4) * 0.2).toFixed(2),
  }));

  // Line-level energy intensity (deterministic spread around plant value)
  const lineChart = lines.map((l) => {
    const variance = (((l.id.charCodeAt(l.id.length - 1) - 48) % 7) - 3) * 0.05;
    const v = +(k.energy * (1 + variance)).toFixed(2);
    return { id: l.id, name: l.name.replace(" Line", ""), value: v };
  });

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Carbon Intensity" value={k.carbon.toFixed(2)} unit="tCO₂e/t" accent="primary" icon={<Leaf className="size-4" />}
          hint={`target ≤0.18 · ${k.carbon <= 0.18 ? "on target" : `+${((k.carbon - 0.18) * 100).toFixed(1)}% gap`}`} />
        <KpiCard label="Energy Intensity" value={k.energy.toFixed(2)} unit="kWh/kg" accent={k.energy <= 0.5 ? "running" : "warning"} icon={<Zap className="size-4" />}
          hint={`renewable ${k.renewable}%`} />
        <KpiCard label="Water Intensity" value={k.water.toFixed(1)} unit="L/L" accent={k.water <= 2.5 ? "running" : "warning"} icon={<Droplet className="size-4" />}
          hint="CIP + process" />
        <KpiCard label="Waste Diverted" value={`${k.wasteDiv}%`} accent={k.wasteDiv >= 95 ? "running" : "warning"} icon={<Recycle className="size-4" />}
          hint={`landfill ${(100 - k.wasteDiv).toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">30-day Trend · Energy & Water</CardTitle></CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gE" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Area type="monotone" dataKey="Energy" stroke="var(--primary)" strokeWidth={2} fill="url(#gE)" />
                  <Area type="monotone" dataKey="Water"  stroke="var(--status-warning)" strokeWidth={1.5} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Sub-meter Status</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 24 }).map((_, i) => {
                const ok = (i * 7 + plantId.charCodeAt(1)) % 11 !== 0;
                return (
                  <div key={i} className="aspect-square rounded grid place-items-center text-[9px] font-medium"
                    style={{ background: ok ? "var(--status-running)" : "var(--status-down)", color: "white" }}
                    title={`Meter SM-${String(i + 1).padStart(2, "0")} · ${ok ? "online" : "fault"}`}>
                    {i + 1}
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] text-muted-foreground mt-2">
              22 / 24 online · 91.7% data completeness
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Line-level Energy Intensity</CardTitle></CardHeader>
        <CardContent>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lineChart} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <YAxis tickFormatter={(v) => v.toFixed(2)} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                  formatter={(v: number) => `${v.toFixed(2)} kWh/kg`}
                />
                <ReferenceLine y={k.energy} stroke="var(--muted-foreground)" strokeDasharray="3 3" label={{ value: "plant avg", position: "right", fontSize: 9, fill: "var(--muted-foreground)" }} />
                <Bar
                  dataKey="value"
                  radius={[3, 3, 0, 0]}
                  cursor="pointer"
                  onClick={(d: { id?: string }) => d?.id && drillToLine(d.id)}
                >
                  {lineChart.map((d, i) => (
                    <Cell key={i} fill={d.value <= k.energy ? "var(--chart-fill-green)" : "var(--chart-fill-amber)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Top Recommendations</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {RECS.map((r, i) => (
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
              <div className="text-right shrink-0">
                <div className="num text-sm font-semibold text-status-running">{r.impact}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{r.unit}</div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}

const RECS = [
  { priority: "high", title: "Compressed air leak audit · utility room",      body: "Pressure baseline drift +9% over 14d · estimated 18 leaks across plant",         impact: "82",  unit: "MWh/yr" },
  { priority: "med",  title: "CIP cycle optimisation · cleaning sequence",    body: "Final rinse can be reduced 20% based on conductivity trend",                  impact: "140", unit: "kL/yr"  },
  { priority: "med",  title: "Boiler O₂ trim · combustion control",           body: "Flue O₂ averaging 6.2% vs 3-4% target · derate steam temp",                    impact: "60",  unit: "MWh/yr" },
  { priority: "low",  title: "LED retrofit · packaging hall",                 body: "Last metal-halide bay · payback 1.4 yr",                                       impact: "22",  unit: "MWh/yr" },
] as const;
