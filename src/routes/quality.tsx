import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { MACHINES, REJECTION_EVENTS, rejectionPareto, machineById, lineById } from "@/lib/mock-data";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { Lightbulb, ShieldCheck } from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { QualityAnalysisTab } from "@/components/QualityAnalysis";

export const Route = createFileRoute("/quality")({
  head: () => ({ meta: [{ title: "Quality Console — FMCG MES" }] }),
  component: QualityPage,
});

function QualityPage() {
  const loading = useInitialLoad(500);
  const par = rejectionPareto();
  const totals = REJECTION_EVENTS.reduce((acc, e) => { acc[e.category] += e.qty; return acc; }, { scrap: 0, rework: 0 });
  const pieData = [
    { name: "Scrap", value: totals.scrap, color: "var(--status-down)" },
    { name: "Rework", value: totals.rework, color: "var(--status-warning)" },
  ];

  // Per machine totals
  const perMachine: Record<string, number> = {};
  REJECTION_EVENTS.forEach((e) => { perMachine[e.machineId] = (perMachine[e.machineId] ?? 0) + e.qty; });

  if (loading) return <PageSkeleton kpis={3} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Analysis · Quality</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Quality Console</h1>
        <p className="text-sm text-muted-foreground mt-1">Live machine-wise rejection, scrap vs rework, Pareto and root-cause recommendations</p>
      </div>

      <Tabs defaultValue="live">
        <TabsList>
          <TabsTrigger value="live">Live</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommend">Recommendations</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-4">
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="bg-surface lg:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Machine-wise Rejection · Today</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {MACHINES.map((m) => {
                    const qty = perMachine[m.id] ?? 0;
                    const tone = qty > 20 ? "border-status-down/50 bg-status-down/5" : qty > 0 ? "border-status-warning/40 bg-status-warning/5" : "border-border bg-card";
                    return (
                      <div key={m.id} className={`rounded-md border p-3 ${tone}`}>
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{lineById(m.lineId)?.name}</div>
                        <div className="text-sm font-medium leading-tight truncate">{m.name}</div>
                        <div className="num text-2xl font-semibold mt-2">{qty}</div>
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">units rejected</div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-surface">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Scrap vs Rework</CardTitle></CardHeader>
              <CardContent>
                <div className="h-64">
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
        </TabsContent>

        <TabsContent value="analysis" className="mt-4 space-y-4">
          <Card className="bg-surface">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Rejection Pareto · By Reason</CardTitle></CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={par} layout="vertical" margin={{ left: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                    <YAxis dataKey="reason" type="category" width={140} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                    <Bar dataKey="qty" fill="var(--status-down)" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface">
            <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> CCP Status Board</CardTitle></CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {MACHINES.filter((m) => m.ccp).map((m) => (
                  <div key={m.id} className="rounded-md border border-border bg-card p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{lineById(m.lineId)?.name}</div>
                        <div className="text-sm font-medium leading-tight">{m.name}</div>
                      </div>
                      <Badge variant="outline" className="bg-accent/10 text-accent border-accent/30 text-[9px] tracking-widest uppercase">CCP</Badge>
                    </div>
                    <div className="mt-2 space-y-1">
                      {m.parameters.length === 0 && <div className="text-xs text-muted-foreground">No live parameters</div>}
                      {m.parameters.map((p, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{p.name}</span>
                          <span className={`mono ${p.ok ? "text-status-running" : "text-status-down"}`}>{p.value}{p.unit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommend" className="mt-4 space-y-3">
          {[
            { title: "Underweight pattern on Soap Line Check Weigher", body: "14 units underweight in last hour. Likely Plodder vacuum drift — verify -720 to -730 mmHg and trim mass setpoint +0.2g.", level: "warning" },
            { title: "Coarse particle reason on Pulveriser", body: "6 rework events. Mesh 62% vs spec 95%. Schedule sieve change before next batch — avoids CCP breach.", level: "down" },
            { title: "Over-bake colour spike on Tunnel Oven", body: "18 scrap units in last batch. Reduce Zone 1 setpoint by 2°C or increase belt speed by 0.05 m/min.", level: "warning" },
          ].map((r, i) => (
            <Card key={i} className={`bg-surface border-l-4 ${r.level === "down" ? "border-l-status-down" : "border-l-status-warning"}`}>
              <CardHeader className="pb-1"><CardTitle className="text-sm flex items-center gap-2"><Lightbulb className="size-4 text-accent" /> {r.title}</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{r.body}</p></CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
