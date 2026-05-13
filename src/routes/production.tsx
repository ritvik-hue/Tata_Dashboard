import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/StatusPill";
import { Badge } from "@/components/ui/badge";
import { LINES, MACHINES, oeeBy, trendData, downtimePareto, lineById, machineById } from "@/lib/mock-data";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from "recharts";
import { Lightbulb, TrendingDown, TrendingUp, Activity, ArrowDown, ArrowUp } from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/production")({
  head: () => ({ meta: [{ title: "Production Analysis — FMCG MES" }] }),
  component: ProductionPage,
});

function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

function ProductionPage() {
  const loading = useInitialLoad(500);
  if (loading) return <PageSkeleton kpis={4} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Analysis · Production</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Production Console</h1>
        <p className="text-sm text-muted-foreground mt-1">Live TV, OEE/APQ analysis, recommendations and upstream/downstream impact</p>
      </div>

      <Tabs defaultValue="live">
        <TabsList>
          <TabsTrigger value="live">Live TV</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommend">Recommendations</TabsTrigger>
          <TabsTrigger value="impact">Up/Downstream</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-4">
          <LiveTV />
        </TabsContent>
        <TabsContent value="analysis" className="mt-4 space-y-4">
          <Analysis />
        </TabsContent>
        <TabsContent value="recommend" className="mt-4 space-y-4">
          <Recommendations />
        </TabsContent>
        <TabsContent value="impact" className="mt-4 space-y-4">
          <Impact />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function LiveTV() {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {MACHINES.map((m) => {
          const isCritical = m.critical;
          const danger = m.status === "down" || (isCritical && m.status === "warning");
          return (
            <div key={m.id} className={`rounded-lg border p-4 transition ${danger ? "border-status-down/60 bg-status-down/5 glow-primary" : isCritical ? "border-primary/40 bg-card" : "border-border bg-card"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{lineById(m.lineId)?.name}</div>
                  <div className="font-semibold leading-tight truncate">{m.name}</div>
                  {isCritical && <Badge variant="outline" className="mt-1 bg-accent/10 text-accent border-accent/30 text-[9px] tracking-widest uppercase">Critical</Badge>}
                </div>
                <StatusPill status={m.status} />
              </div>
              <div className="mt-3 num text-3xl font-semibold text-primary">{m.status === "running" ? pct(m.oee) : "—"}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">OEE</div>
              <div className="mt-2 grid grid-cols-3 gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                <div>A<div className="num text-xs text-foreground">{pct(m.availability)}</div></div>
                <div>P<div className="num text-xs text-foreground">{pct(m.performance)}</div></div>
                <div>Q<div className="num text-xs text-foreground">{pct(m.quality)}</div></div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Analysis() {
  const [lineId, setLineId] = useState<string>("all");
  const [period, setPeriod] = useState("7");
  const data = trendData(Number(period));
  const filtered = lineId === "all" ? oeeBy() : oeeBy(lineId);
  const par = downtimePareto();

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Select value={lineId} onValueChange={setLineId}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Lines</SelectItem>
            {LINES.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">7 days</SelectItem>
            <SelectItem value="14">14 days</SelectItem>
            <SelectItem value="30">30 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="OEE" value={pct(filtered.oee)} accent="text-primary" icon={<Activity className="size-4" />} />
        <Stat label="Availability" value={pct(filtered.a)} accent="text-status-running" />
        <Stat label="Performance" value={pct(filtered.p)} accent="text-accent" />
        <Stat label="Quality" value={pct(filtered.q)} accent="text-chart-3" />
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">APQ Trend</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[0.5, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="A" stroke="var(--status-running)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="P" stroke="var(--accent)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Q" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="OEE" stroke="var(--primary)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Downtime Pareto</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={par} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis dataKey="reason" type="category" width={140} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Bar dataKey="minutes" fill="var(--accent)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function Recommendations() {
  const recs = [
    { line: "Soap Line 1", title: "Set Plodder vacuum to -730 mmHg", body: "BPR target for SOAP-LAV-100. Current -720 mmHg drifting upper bound — risk of soft bar.", level: "warning" },
    { line: "Cookie Line 1", title: "Increase oven Zone 1 to 182°C", body: "Last 3 batches showed under-bake colour reject 1.2%. BPR setpoint is 180-185°C.", level: "primary" },
    { line: "Masala Line 1", title: "Pulveriser mesh below spec — schedule sieve change", body: "Mesh 62% pass vs spec >95%. Continued run will trigger CCP breach.", level: "down" },
    { line: "Beverage Line 1", title: "Hold Filler — Capper in changeover", body: "Capper still in changeover (22 min). Holding Filler avoids 4,500 uncapped bottles.", level: "warning" },
  ];
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {recs.map((r, i) => (
        <Card key={i} className={`bg-surface border-l-4 ${r.level === "down" ? "border-l-status-down" : r.level === "warning" ? "border-l-status-warning" : "border-l-primary"}`}>
          <CardHeader className="pb-1 flex-row items-start justify-between space-y-0">
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{r.line}</div>
              <CardTitle className="text-sm mt-1 flex items-center gap-2"><Lightbulb className="size-4 text-accent" /> {r.title}</CardTitle>
            </div>
          </CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">{r.body}</p></CardContent>
        </Card>
      ))}
    </div>
  );
}

function Impact() {
  const critical = MACHINES.find((m) => m.critical && m.status !== "running") ?? MACHINES.find((m) => m.critical)!;
  const lineMs = MACHINES.filter((m) => m.lineId === critical.lineId);
  const idx = lineMs.findIndex((m) => m.id === critical.id);
  const upstream = lineMs.slice(0, idx);
  const downstream = lineMs.slice(idx + 1);

  return (
    <div className="space-y-4">
      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Critical Machine Impact</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-status-down/50 bg-status-down/10 p-4">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{lineById(critical.lineId)?.name}</div>
              <div className="font-semibold">{critical.name}</div>
              <div className="mt-2"><StatusPill status={critical.status} /></div>
            </div>
            <div className="text-sm text-muted-foreground">If this machine goes down, upstream starves and downstream stops within minutes.</div>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><ArrowUp className="size-4 text-status-warning" /> Upstream</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {upstream.length === 0 && <div className="text-sm text-muted-foreground">No upstream machines.</div>}
            {upstream.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-md border border-border bg-card p-3">
                <div><div className="text-sm font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{m.type}</div></div>
                <div className="flex items-center gap-2"><TrendingUp className="size-4 text-status-warning" /><StatusPill status={m.status} /></div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><ArrowDown className="size-4 text-status-down" /> Downstream</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {downstream.length === 0 && <div className="text-sm text-muted-foreground">No downstream machines.</div>}
            {downstream.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-md border border-border bg-card p-3">
                <div><div className="text-sm font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{m.type}</div></div>
                <div className="flex items-center gap-2"><TrendingDown className="size-4 text-status-down" /><StatusPill status={m.status} /></div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, accent, icon }: { label: string; value: string; accent: string; icon?: React.ReactNode }) {
  return (
    <Card className="bg-surface">
      <CardContent className="pt-5">
        <div className="flex items-center justify-between">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
          {icon && <span className={accent}>{icon}</span>}
        </div>
        <div className={`num text-3xl font-semibold mt-1 ${accent}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
