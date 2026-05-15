import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PLANTS, LINES, MACHINES, REJECTION_EVENTS, lineById, plantById,
} from "@/lib/mock-data";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, ReferenceLine,
} from "recharts";
import { ShieldCheck, XOctagon, AlertTriangle, ArrowRight, Factory } from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import { LineCarousel } from "@/components/LineCarousel";
import { KpiCard } from "@/components/KpiCard";
import { QualityAnalysisTab } from "@/components/QualityAnalysis";
import { QualityRecommendationsTab } from "@/components/QualityRecommendations";

const qualitySearch = z.object({ plant: z.string().optional(), line: z.string().optional() });

export const Route = createFileRoute("/quality")({
  head: () => ({ meta: [{ title: "Quality Console — FMCG MES" }] }),
  validateSearch: qualitySearch,
  component: QualityPage,
});

function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

function QualityPage() {
  const loading = useInitialLoad(500);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/quality" });
  const plantId = search.plant && PLANTS.some((p) => p.id === search.plant) ? search.plant : undefined;
  const setPlant = (id: string | undefined) => navigate({ search: id ? { plant: id } : {} });

  if (loading) return <PageSkeleton kpis={4} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold tracking-tight">Quality</h1>
        {plantId && <span className="text-xs text-muted-foreground">{plantById(plantId)?.name}</span>}
        <PlantSelector value={plantId} onChange={setPlant} label="" />
      </div>

      <Tabs defaultValue="live">
        <TabsList>
          <TabsTrigger value="live">Live</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommend">Recommendations</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-4">
          {plantId
            ? <SinglePlantLive plantId={plantId} />
            : <AllPlantsLive onPickPlant={setPlant} />}
        </TabsContent>

        <TabsContent value="analysis" className="mt-4 space-y-4">
          <QualityAnalysisTab />
        </TabsContent>

        <TabsContent value="recommend" className="mt-4">
          <QualityRecommendationsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ─── All Plants — quality comparison ─── */

function AllPlantsLive({ onPickPlant }: { onPickPlant: (id: string) => void }) {
  const rows = useMemo(() => {
    return PLANTS.map((p) => {
      const lineIds = new Set(LINES.filter((l) => l.plantId === p.id).map((l) => l.id));
      const ms = MACHINES.filter((m) => lineIds.has(m.lineId));
      const ids = new Set(ms.map((m) => m.id));
      const evs = REJECTION_EVENTS.filter((e) => ids.has(e.machineId));
      const scrap = evs.filter((e) => e.category === "scrap").reduce((s, e) => s + e.qty, 0);
      const rework = evs.filter((e) => e.category === "rework").reduce((s, e) => s + e.qty, 0);
      const totalRej = scrap + rework;
      const running = ms.filter((m) => m.status !== "idle" && m.status !== "down");
      const q = running.length ? running.reduce((s, m) => s + m.quality, 0) / running.length : 0;
      const fpy = q * 100;

      // top reject reason
      const reasons: Record<string, number> = {};
      evs.forEach((e) => { reasons[e.reason] = (reasons[e.reason] ?? 0) + e.qty; });
      const topReason = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

      return {
        plant: p, fpy, rejects: totalRej, scrap, rework, events: evs.length, topReason,
        product: LINES.find((l) => l.plantId === p.id)?.product ?? "—",
        status: fpy < 95 ? "red" : fpy < 97 ? "amber" : "green" as const,
      };
    });
  }, []);

  const groupFPY = rows.reduce((s, r) => s + r.fpy, 0) / rows.length;
  const totalRejects = rows.reduce((s, r) => s + r.rejects, 0);
  const totalScrap = rows.reduce((s, r) => s + r.scrap, 0);
  const totalRework = rows.reduce((s, r) => s + r.rework, 0);

  const sorted = [...rows].sort((a, b) => b.fpy - a.fpy);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const chartData = rows.map((r) => ({
    id: r.plant.id,
    plant: r.plant.name.replace(" Plant", ""),
    FPY: +r.fpy.toFixed(1),
    fill: r.status === "red" ? "var(--chart-fill-red)"
      : r.status === "amber" ? "var(--chart-fill-amber)"
      : "var(--chart-fill-green)",
  }));

  const pieData = [
    { name: "Scrap",  value: totalScrap,  color: "var(--status-down)" },
    { name: "Rework", value: totalRework, color: "var(--status-warning)" },
  ];

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Group FPY"
          value={`${groupFPY.toFixed(1)}%`}
          accent={groupFPY >= 97 ? "running" : groupFPY >= 95 ? "warning" : "down"}
          icon={<ShieldCheck className="size-4" />}
          hint="target ≥97%"
        />
        <KpiCard
          label="Total Rejection"
          value={totalRejects.toLocaleString()}
          unit="units"
          accent="down"
          icon={<XOctagon className="size-4" />}
          hint={`${rows.reduce((s, r) => s + r.events, 0)} events logged`}
        />
        <KpiCard
          label="Scrap"
          value={totalScrap.toString()}
          unit="units"
          accent="down"
          hint={`${((totalScrap / Math.max(1, totalRejects)) * 100).toFixed(0)}% of rejection`}
        />
        <KpiCard
          label="Rework"
          value={totalRework.toString()}
          unit="units"
          accent="warning"
          hint={`${((totalRework / Math.max(1, totalRejects)) * 100).toFixed(0)}% of rejection`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 bg-surface">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">First-Pass Yield · by Plant</CardTitle>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Avg {groupFPY.toFixed(1)}% · target 97%
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="plant" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis domain={[90, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                    formatter={(v: number) => `${v.toFixed(1)}%`}
                  />
                  <ReferenceLine y={97} stroke="var(--status-running)" strokeDasharray="3 3" />
                  <Bar
                    dataKey="FPY"
                    radius={[4, 4, 0, 0]}
                    barSize={28}
                    cursor="pointer"
                    onClick={(d: { id?: string }) => d?.id && onPickPlant(d.id)}
                  >
                    {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Scrap vs Rework · Group</CardTitle></CardHeader>
          <CardContent>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={36} outerRadius={62} paddingAngle={2}>
                    {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center mt-2">
              <div><div className="num text-lg font-semibold text-status-down">{totalScrap}</div><div className="text-[9px] uppercase tracking-wider text-muted-foreground">Scrap</div></div>
              <div><div className="num text-lg font-semibold text-status-warning">{totalRework}</div><div className="text-[9px] uppercase tracking-wider text-muted-foreground">Rework</div></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Best Plant</CardTitle></CardHeader>
          <CardContent>
            <button onClick={() => onPickPlant(best.plant.id)} className="text-left w-full">
              <div className="text-xs text-muted-foreground">{best.plant.location}</div>
              <div className="text-base font-semibold mt-0.5 hover:text-primary transition">{best.plant.name}</div>
              <div className="num text-2xl font-semibold text-status-running mt-1">{best.fpy.toFixed(1)}%</div>
              <div className="text-[10px] uppercase tracking-wider text-status-running">FPY · {best.product}</div>
            </button>
          </CardContent>
        </Card>
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Lowest Plant</CardTitle></CardHeader>
          <CardContent>
            <button onClick={() => onPickPlant(worst.plant.id)} className="text-left w-full">
              <div className="text-xs text-muted-foreground">{worst.plant.location}</div>
              <div className="text-base font-semibold mt-0.5 hover:text-primary transition">{worst.plant.name}</div>
              <div className="num text-2xl font-semibold text-status-warning mt-1">{worst.fpy.toFixed(1)}%</div>
              <div className="text-[10px] uppercase tracking-wider text-status-warning">FPY · top reason "{worst.topReason}"</div>
            </button>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Plants · drill down</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border">
                <th className="text-left font-medium py-2 pr-3">Plant</th>
                <th className="text-left font-medium py-2 pr-3">Product</th>
                <th className="text-right font-medium py-2 pr-3">FPY</th>
                <th className="text-right font-medium py-2 pr-3">Rejection</th>
                <th className="text-right font-medium py-2 pr-3">Scrap</th>
                <th className="text-right font-medium py-2 pr-3">Rework</th>
                <th className="text-left font-medium py-2 pr-3">Top reason</th>
                <th className="text-right font-medium py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.plant.id}
                  onClick={() => onPickPlant(r.plant.id)}
                  className="border-b border-border last:border-0 hover:bg-sidebar-accent/40 cursor-pointer transition"
                >
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <Factory className="size-4 text-primary" />
                      <div>
                        <div className="font-medium">{r.plant.name}</div>
                        <div className="text-[11px] text-muted-foreground">{r.plant.location}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-muted-foreground">{r.product}</td>
                  <td className="py-3 pr-3 text-right num font-semibold"
                    style={{ color: r.status === "red" ? "var(--status-down)" : r.status === "amber" ? "var(--status-warning)" : "var(--status-running)" }}>
                    {r.fpy.toFixed(1)}%
                  </td>
                  <td className="py-3 pr-3 text-right num">{r.rejects}</td>
                  <td className="py-3 pr-3 text-right num text-status-down">{r.scrap}</td>
                  <td className="py-3 pr-3 text-right num text-status-warning">{r.rework}</td>
                  <td className="py-3 pr-3 text-muted-foreground text-xs truncate max-w-[180px]">{r.topReason}</td>
                  <td className="py-3 pr-3 text-right">
                    <ArrowRight className="size-4 inline-block text-muted-foreground" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}

/* ─── Single plant — machine-rejection grid + scrap/rework donut ─── */

function SinglePlantLive({ plantId }: { plantId: string }) {
  const search = Route.useSearch();
  const [lineId, setLineId] = useState<string | undefined>(
    search.line && LINES.some((l) => l.id === search.line && l.plantId === plantId) ? search.line : undefined,
  );

  const { machines, rejEvents } = useMemo(() => {
    const plantLineIds = new Set(LINES.filter((l) => l.plantId === plantId).map((l) => l.id));
    const activeLineIds = lineId ? new Set([lineId]) : plantLineIds;
    const ms = MACHINES.filter((m) => activeLineIds.has(m.lineId));
    const ids = new Set(ms.map((m) => m.id));
    return {
      machines: ms,
      rejEvents: REJECTION_EVENTS.filter((r) => ids.has(r.machineId)),
    };
  }, [plantId, lineId]);

  const totals = rejEvents.reduce((acc, e) => { acc[e.category] += e.qty; return acc; }, { scrap: 0, rework: 0 });
  const pieData = [
    { name: "Scrap",  value: totals.scrap,  color: "var(--status-down)" },
    { name: "Rework", value: totals.rework, color: "var(--status-warning)" },
  ];
  const perMachine: Record<string, number> = {};
  rejEvents.forEach((e) => { perMachine[e.machineId] = (perMachine[e.machineId] ?? 0) + e.qty; });

  const totalRej = totals.scrap + totals.rework;
  const running = machines.filter((m) => m.status !== "idle" && m.status !== "down");
  const fpy = running.length ? (running.reduce((s, m) => s + m.quality, 0) / running.length) * 100 : 0;

  return (
    <>
      <LineCarousel
        plantId={plantId}
        value={lineId}
        onChange={setLineId}
        kpiFor={(l) => ({
          label: "FPY",
          value: `${(l.quality * 100).toFixed(1)}%`,
          tone: l.quality >= 0.97 ? "green" : l.quality >= 0.95 ? "amber" : "red",
        })}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label={lineId ? "Line FPY" : "Plant FPY"} value={`${fpy.toFixed(1)}%`}
          accent={fpy >= 97 ? "running" : fpy >= 95 ? "warning" : "down"}
          icon={<ShieldCheck className="size-4" />} hint="target ≥97%" />
        <KpiCard label="Rejection Today" value={totalRej.toString()} unit="units" accent="down"
          icon={<XOctagon className="size-4" />} hint={`${rejEvents.length} events logged`} />
        <KpiCard label="Scrap" value={totals.scrap.toString()} unit="units" accent="down"
          hint={`${totalRej ? ((totals.scrap / totalRej) * 100).toFixed(0) : 0}% of rejection`} />
        <KpiCard label="Rework" value={totals.rework.toString()} unit="units" accent="warning"
          hint={`${totalRej ? ((totals.rework / totalRej) * 100).toFixed(0) : 0}% of rejection`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="bg-surface lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Machine-wise Rejection · Today</CardTitle></CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {machines.map((m) => {
                const qty = perMachine[m.id] ?? 0;
                const tone = qty > 20 ? "border-status-down/50 bg-status-down/5" : qty > 0 ? "border-status-warning/40 bg-status-warning/5" : "border-border bg-card";
                return (
                  <Link
                    key={m.id}
                    to="/rejection"
                    search={{ plant: plantId, line: m.lineId, machine: m.id }}
                    title={`Log rejection · ${m.name}`}
                    className={`block rounded-md border p-3 hover:border-primary/60 transition cursor-pointer ${tone}`}
                  >
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{lineById(m.lineId)?.name}</div>
                    <div className="text-sm font-medium leading-tight truncate">{m.name}</div>
                    <div className="num text-2xl font-semibold mt-2">{qty}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">units rejected</div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Scrap vs Rework</CardTitle></CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-center">
              <div><div className="num text-xl font-semibold text-status-down">{totals.scrap}</div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Scrap</div></div>
              <div><div className="num text-xl font-semibold text-status-warning">{totals.rework}</div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Rework</div></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
