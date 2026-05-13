import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, AlertTriangle, Calendar, GitBranch, ShieldCheck, Wrench, XOctagon, TrendingUp, Gauge } from "lucide-react";
import { KpiCard } from "@/components/KpiCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/StatusPill";
import { LINES, MACHINES, PLAN, DOWNTIME_EVENTS, REJECTION_EVENTS, oeeBy, lineById, trendData } from "@/lib/mock-data";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Overview — FMCG MES" }] }),
  component: Overview,
});

function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

function Overview() {
  const loading = useInitialLoad(500);
  if (loading) return <PageSkeleton kpis={4} rows={5} />;

  const all = oeeBy();
  const activeBatches = PLAN.filter((p) => p.status === "active").length;
  const openDowntime = DOWNTIME_EVENTS.filter((d) => !d.endTime);
  const totalRejQty = REJECTION_EVENTS.reduce((s, r) => s + r.qty, 0);
  const trend = trendData(14);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Operations</div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Plant Overview</h1>
          <p className="text-sm text-muted-foreground mt-1">Real-time KPIs across all production lines · Synced with SAP plan · {new Date().toLocaleString()}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <QuickLink to="/planning" icon={<Calendar className="size-3.5" />} label="Planning" />
          <QuickLink to="/bpr" icon={<GitBranch className="size-3.5" />} label="BPR Timeline" />
          <QuickLink to="/production" icon={<Activity className="size-3.5" />} label="Live TV" />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Plant OEE" value={pct(all.oee)} accent="primary" icon={<Gauge className="size-4" />} hint={`A ${pct(all.a)} · P ${pct(all.p)} · Q ${pct(all.q)}`} />
        <KpiCard label="Active Batches" value={activeBatches} accent="running" icon={<TrendingUp className="size-4" />} hint={`${LINES.length} lines online`} />
        <KpiCard label="Open Downtime" value={openDowntime.length} accent="warning" icon={<AlertTriangle className="size-4" />} hint={`${openDowntime.reduce((s, d) => s + d.duration, 0)} min total`} />
        <KpiCard label="Rejection Today" value={totalRejQty} unit="units" accent="down" icon={<XOctagon className="size-4" />} hint={`${REJECTION_EVENTS.length} events logged`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 bg-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">OEE Trend · 14 days</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis domain={[0.5, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                  <Area type="monotone" dataKey="OEE" stroke="var(--primary)" strokeWidth={2} fill="url(#g1)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Lines</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {LINES.map((line) => {
              const ms = MACHINES.filter((m) => m.lineId === line.id);
              const oee = oeeBy(line.id).oee;
              const issue = ms.some((m) => m.status === "down" || m.status === "warning");
              return (
                <Link key={line.id} to="/bpr" className="flex items-center justify-between rounded-md border border-border bg-card p-3 hover:border-primary/50 transition">
                  <div>
                    <div className="text-sm font-medium">{line.name}</div>
                    <div className="text-xs text-muted-foreground">{line.product} · {ms.length} machines</div>
                  </div>
                  <div className="text-right">
                    <div className="num text-base font-semibold">{pct(oee)}</div>
                    <div className="text-[10px] uppercase tracking-wider" style={{ color: issue ? "var(--status-warning)" : "var(--status-running)" }}>
                      {issue ? "Attention" : "Healthy"}
                    </div>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Critical Machines · Live</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {MACHINES.filter((m) => m.critical).slice(0, 8).map((m) => (
              <div key={m.id} className="rounded-md border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-muted-foreground">{lineById(m.lineId)?.name}</div>
                    <div className="text-sm font-medium leading-tight">{m.name}</div>
                  </div>
                  <StatusPill status={m.status} />
                </div>
                <div className="mt-2 num text-2xl font-semibold">{m.status === "running" ? pct(m.oee) : "—"}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">OEE</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <RoleCard to="/production" icon={<Activity className="size-5" />} title="Production" desc="Live TV dashboards, OEE/APQ analysis, recommendations and up/downstream impact." />
        <RoleCard to="/quality" icon={<ShieldCheck className="size-5" />} title="Quality" desc="Live rejection by machine, scrap vs rework, Pareto and root-cause recommendations." />
        <RoleCard to="/maintenance" icon={<Wrench className="size-5" />} title="Maintenance" desc="EMS — specific energy consumption per machine and production module." />
      </div>
    </div>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 hover:border-primary/50 transition">
      {icon} {label}
    </Link>
  );
}

function RoleCard({ to, icon, title, desc }: { to: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link to={to} className="group block rounded-lg border border-border bg-card p-5 hover:border-primary/60 transition">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-md grid place-items-center bg-primary/15 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition">{icon}</div>
        <div className="font-semibold">{title}</div>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
    </Link>
  );
}
