import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { cn } from "@/lib/utils";
import {
  PROD_LINES, oeeTrend, productionVsPlan, hoursAnalysis, downtimePareto,
  rejectionPareto, plantCompare, RECOMMENDATIONS, REC_CATEGORY_META,
  type ProdLine, type ProdMachine, type Recommendation, type RecCategory, type RecPriority,
} from "@/data/production";
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend, ComposedChart, ReferenceLine,
} from "recharts";
import {
  Activity, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock,
  Factory, Lightbulb, TrendingUp, X, Zap, Filter, Info, Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/production")({
  head: () => ({ meta: [{ title: "Production Console — FMCG MES" }] }),
  component: ProductionPage,
});

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const fmtINR = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function ProductionPage() {
  const loading = useInitialLoad(400);
  const [tab, setTab] = useState<"live" | "analysis" | "recommend">("live");
  if (loading) return <PageSkeleton kpis={6} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Analysis</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Production</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Live machine throughput · OEE trends · Smart recommendations across all 5 product lines
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="live">Live Dashboard</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="recommend">Recommendations</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-4"><LiveTab /></TabsContent>
        <TabsContent value="analysis" className="mt-4 space-y-4"><AnalysisTab /></TabsContent>
        <TabsContent value="recommend" className="mt-4 space-y-4"><RecommendTab /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ═══════════════════ TAB 1 — LIVE DASHBOARD ═══════════════════ */

function LiveTab() {
  const [selectedId, setSelectedId] = useState(PROD_LINES[0].id);
  const [tick, setTick] = useState(0);
  const [updatedAgo, setUpdatedAgo] = useState(0);

  useEffect(() => {
    const t = setInterval(() => { setTick((t) => t + 1); setUpdatedAgo(0); }, 30_000);
    const t2 = setInterval(() => setUpdatedAgo((s) => s + 1), 1000);
    return () => { clearInterval(t); clearInterval(t2); };
  }, []);

  const line = PROD_LINES.find((l) => l.id === selectedId)!;

  return (
    <div className="space-y-4">
      {/* Refresh indicator */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <span className="text-status-running pulse-dot" />
          <span>Live · auto-refresh 30s</span>
          <span className="text-muted-foreground/60">· Updated {updatedAgo}s ago</span>
        </div>
        <span className="text-muted-foreground">Tick #{tick}</span>
      </div>

      {/* Row 1 — Line carousel */}
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
        {PROD_LINES.map((l) => (
          <LineCard key={l.id} line={l} selected={l.id === selectedId} onClick={() => setSelectedId(l.id)} tick={tick} />
        ))}
      </div>

      {/* Row 2 — KPI strip */}
      <KpiStrip line={line} tick={tick} />

      {/* Row 3 — Line flow */}
      <LineFlow line={line} />

      {/* Row 4 — Machine parameter cards */}
      <div className="grid lg:grid-cols-2 gap-3">
        {line.machines.map((m) => <MachineCard key={m.id} machine={m} tick={tick} />)}
      </div>

      {/* Row 5 — Bottom utility */}
      <UtilityStrip line={line} />
    </div>
  );
}

function LineCard({ line, selected, onClick, tick }: { line: ProdLine; selected: boolean; onClick: () => void; tick: number }) {
  const oeeColor = line.oee >= 0.75 ? "text-status-running" : line.oee >= 0.6 ? "text-status-warning" : "text-status-down";
  const statusMap: Record<ProdLine["status"], { label: string; cls: string }> = {
    running:    { label: "Running",     cls: "text-status-running bg-status-running/10 border-status-running/30" },
    slow:       { label: "Slow",        cls: "text-status-warning bg-status-warning/10 border-status-warning/30" },
    ccp_alert:  { label: "CCP Alert",   cls: "text-status-down bg-status-down/15 border-status-down/40" },
    changeover: { label: "Changeover",  cls: "text-status-changeover bg-status-changeover/10 border-status-changeover/30" },
    down:       { label: "Down",        cls: "text-status-down bg-status-down/15 border-status-down/40" },
  };
  const s = statusMap[line.status];

  return (
    <button
      onClick={onClick}
      className={cn(
        "min-w-[260px] text-left rounded-lg border bg-card p-4 transition shrink-0",
        selected ? "border-primary ring-2 ring-primary/30 glow-primary" : "border-border hover:border-primary/50",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{line.plant}</div>
          <div className="font-semibold leading-tight truncate">{line.name}</div>
          <div className="text-xs text-muted-foreground mt-0.5 truncate">{line.product}</div>
        </div>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider", s.cls)}>
          <span className="size-1.5 rounded-full bg-current" />{s.label}
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className={cn("num text-3xl font-semibold", oeeColor)}>{pct(line.oee)}</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">OEE</div>
        </div>
        <Sparkline data={line.spark} className="w-24 h-10" tick={tick} />
      </div>
    </button>
  );
}

function KpiStrip({ line, tick }: { line: ProdLine; tick: number }) {
  // Subtle jitter
  const j = (n: number, k = 0.01) => n * (1 + (Math.sin(tick + n) * k));
  const oee = j(line.oee);
  const items = [
    { label: "OEE",          value: pct(oee),          sub: "A×P×Q · Target ≥75%", bar: "bg-primary" },
    { label: "Availability", value: pct(line.availability), sub: "Run / Planned",      bar: "bg-status-running" },
    { label: "Performance",  value: pct(line.performance),  sub: "Actual / Ideal rate",bar: "bg-accent" },
    { label: "Quality",      value: pct(line.quality),      sub: "Good / Total",       bar: "bg-chart-3" },
    { label: "Output Now",   value: `${line.outputNow.toLocaleString()} / ${line.outputTarget.toLocaleString()}`, sub: `${Math.round(line.outputNow / line.outputTarget * 100)}% of target`, bar: "bg-chart-1" },
    { label: "Rate",         value: `${line.rateNow.toLocaleString()} / ${line.rateTarget.toLocaleString()} bph`, sub: `${Math.round((line.rateNow / line.rateTarget - 1) * 100)}% vs target`, bar: "bg-chart-4" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {items.map((k) => (
        <div key={k.label} className="rounded-lg border border-border bg-card p-4 relative overflow-hidden">
          <div className={cn("absolute left-0 top-0 bottom-0 w-1", k.bar)} />
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{k.label}</div>
          <div className="num text-xl font-semibold mt-1">{k.value}</div>
          <div className="text-[10px] text-muted-foreground mt-1">{k.sub}</div>
        </div>
      ))}
    </div>
  );
}

function LineFlow({ line }: { line: ProdLine }) {
  const dotColor = (s: ProdMachine["status"]) =>
    s === "green" ? "bg-status-running" : s === "amber" ? "bg-status-warning" :
    s === "red" ? "bg-status-down" : s === "purple" ? "bg-status-changeover" : "bg-status-idle";
  return (
    <Card className="bg-surface">
      <CardHeader className="pb-2"><CardTitle className="text-sm">Line Flow · {line.name}</CardTitle></CardHeader>
      <CardContent>
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {line.machines.map((m, i) => (
            <div key={m.id} className="flex items-center shrink-0">
              <a
                href={`#mc-${m.id}`}
                className="rounded-md border border-border bg-card px-3 py-2 min-w-[140px] hover:border-primary/60 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Step {m.step}</span>
                  <span className={cn("size-2 rounded-full", dotColor(m.status))} />
                </div>
                <div className="text-xs font-medium leading-tight mt-1">{m.name}</div>
                <div className="flex items-center justify-between mt-1">
                  <Badge variant="outline" className={cn("text-[9px] tracking-wider uppercase", m.ccp && "bg-accent/10 text-accent border-accent/30")}>
                    {m.type}
                  </Badge>
                  <span className="num text-[10px] text-muted-foreground">{pct(m.oee)}</span>
                </div>
              </a>
              {i < line.machines.length - 1 && (
                <svg className="w-6 h-6 text-primary/60 shrink-0" viewBox="0 0 24 24" fill="none">
                  <line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="1.5" className="flow-line" />
                  <polyline points="16,6 22,12 16,18" stroke="currentColor" strokeWidth="1.5" fill="none" />
                </svg>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function MachineCard({ machine, tick }: { machine: ProdMachine; tick: number }) {
  const dotColor = machine.status === "green" ? "text-status-running" :
                   machine.status === "amber" ? "text-status-warning" :
                   machine.status === "red" ? "text-status-down" :
                   machine.status === "purple" ? "text-status-changeover" : "text-status-idle";
  const primary = machine.parameters[0];
  return (
    <Card id={`mc-${machine.id}`} className="bg-card">
      <CardHeader className="pb-2 flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-sm">{machine.name}</CardTitle>
          <div className="flex items-center gap-1.5 mt-1">
            <Badge variant="outline" className="text-[9px] tracking-wider uppercase">{machine.type}</Badge>
            {machine.ccp && <Badge variant="outline" className="text-[9px] bg-accent/10 text-accent border-accent/30 tracking-wider uppercase">CCP</Badge>}
          </div>
        </div>
        <span className={cn("inline-flex items-center gap-1 text-[10px] uppercase tracking-wider", dotColor)}>
          <span className="size-2 rounded-full bg-current" /> {machine.status}
        </span>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-md border border-border bg-surface/40 p-2 space-y-1">
          {machine.parameters.map((p) => (
            <div key={p.name} className="flex items-center justify-between text-xs gap-2">
              <span className="text-muted-foreground truncate">{p.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className={cn("num font-medium", !p.ok ? "text-status-down" : p.warn ? "text-status-warning" : "text-foreground")}>
                  {p.value}{p.unit && <span className="text-muted-foreground ml-0.5">{p.unit}</span>}
                </span>
                {p.spec && <span className="text-[10px] text-muted-foreground">{p.spec}</span>}
                <span className={cn("size-1.5 rounded-full",
                  !p.ok ? "bg-status-down" : p.warn ? "bg-status-warning" : "bg-status-running")} />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[["OEE", machine.oee], ["A", machine.availability], ["P", machine.performance], ["Q", machine.quality]].map(([k, v]) => (
            <div key={k as string}>
              <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{k}</div>
              <div className="num text-sm font-semibold">{pct(v as number)}</div>
            </div>
          ))}
        </div>
        {primary?.trend && <Sparkline data={primary.trend} className="w-full h-10" tick={tick} />}
      </CardContent>
    </Card>
  );
}

function UtilityStrip({ line }: { line: ProdLine }) {
  const ccp = line.machines.filter((m) => m.ccp);
  const g = ccp.filter((m) => m.status === "green").length;
  const a = ccp.filter((m) => m.status === "amber").length;
  const r = ccp.filter((m) => m.status === "red").length;
  return (
    <div className="grid md:grid-cols-3 gap-3">
      <Card className="bg-surface"><CardHeader className="pb-2"><CardTitle className="text-sm">CCP Status</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-running" /><span className="num font-semibold">{g}</span><span className="text-muted-foreground text-xs">green</span></div>
            <div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-warning" /><span className="num font-semibold">{a}</span><span className="text-muted-foreground text-xs">amber</span></div>
            <div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-down" /><span className="num font-semibold">{r}</span><span className="text-muted-foreground text-xs">red</span></div>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-surface"><CardHeader className="pb-2"><CardTitle className="text-sm">Active Alerts (30 min)</CardTitle></CardHeader>
        <CardContent className="max-h-32 overflow-y-auto space-y-1.5">
          {line.alerts.map((al, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <span className={cn("size-1.5 rounded-full mt-1.5 shrink-0",
                al.severity === "high" ? "bg-status-down" : al.severity === "med" ? "bg-status-warning" : "bg-status-idle")} />
              <div className="flex-1"><div>{al.text}</div><div className="text-[10px] text-muted-foreground">{al.time}</div></div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="bg-surface"><CardHeader className="pb-2"><CardTitle className="text-sm">Shift Remaining</CardTitle></CardHeader>
        <CardContent>
          <div className="num text-2xl font-semibold text-primary">2h 14m</div>
          <div className="text-xs text-muted-foreground mt-1">
            Projected EOS: <span className="num text-foreground">{Math.round(line.outputNow + line.rateNow * 2.2).toLocaleString()}</span> units
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Sparkline({ data, className, tick = 0 }: { data: number[]; className?: string; tick?: number }) {
  const w = 120, h = 40;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none">
      <polyline fill="none" stroke="var(--primary)" strokeWidth="1.5" points={pts}
        style={{ strokeDasharray: 200, strokeDashoffset: 0, transition: "all 0.6s ease" }} key={tick} />
    </svg>
  );
}

/* ═══════════════════ TAB 2 — ANALYSIS ═══════════════════ */

function AnalysisTab() {
  const [plant, setPlant] = useState("all");
  const [line, setLine] = useState("all");
  const [machine, setMachine] = useState("all");
  const [range, setRange] = useState("7");
  const [periodicity, setPeriodicity] = useState("daily");
  const [drawer, setDrawer] = useState<{ open: boolean; title: string; rows: { time: string; machine: string; duration: string; reason: string; loggedBy: string }[] }>({ open: false, title: "", rows: [] });

  const days = Number(range);
  const trend = useMemo(() => oeeTrend(days), [days]);
  const pvp = useMemo(() => productionVsPlan(days), [days]);
  const ha = useMemo(() => hoursAnalysis(days), [days]);

  const lineOptions = useMemo(() => PROD_LINES.filter((l) => plant === "all" || l.plant.toLowerCase().startsWith(plant)), [plant]);
  const machineOptions = useMemo(() => {
    const ls = lineOptions.filter((l) => line === "all" || l.id === line);
    return ls.flatMap((l) => l.machines.map((m) => ({ id: m.id, name: `${l.name} · ${m.name}` })));
  }, [lineOptions, line]);

  const breadcrumb = [
    plant === "all" ? "All Plants" : PROD_LINES.find((l) => l.plant.toLowerCase().startsWith(plant))?.plant,
    line === "all" ? "All Lines" : PROD_LINES.find((l) => l.id === line)?.name,
    machine === "all" ? "All Machines" : machineOptions.find((m) => m.id === machine)?.name,
    `last ${range} days · ${periodicity}`,
  ].filter(Boolean).join(" › ");

  const openDowntimeDrawer = (reason: string) => {
    setDrawer({
      open: true, title: `Downtime · ${reason}`,
      rows: Array.from({ length: 6 }, (_, i) => ({
        time: `D-${i} 08:${20 + i * 7}`,
        machine: PROD_LINES[i % 5].machines[0].name,
        duration: `${15 + i * 6} min`,
        reason: `${reason} — operator note ${i + 1}`,
        loggedBy: ["R. Kumar", "S. Patil", "A. Singh"][i % 3],
      })),
    });
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur -mx-6 px-6 py-2 border-b border-border space-y-2">
        <div className="flex flex-wrap gap-2 items-center">
          <FilterSelect value={plant} onChange={setPlant} label="Plant" options={[
            { v: "all", l: "All Plants" }, { v: "pune", l: "Pune" }, { v: "indore", l: "Indore" },
            { v: "nashik", l: "Nashik" }, { v: "mumbai", l: "Mumbai" }, { v: "bangalore", l: "Bangalore" },
          ]} />
          <FilterSelect value={line} onChange={setLine} label="Line" options={[{ v: "all", l: "All Lines" }, ...lineOptions.map((l) => ({ v: l.id, l: l.name }))]} />
          <FilterSelect value={machine} onChange={setMachine} label="Machine" options={[{ v: "all", l: "All Machines" }, ...machineOptions.map((m) => ({ v: m.id, l: m.name }))]} />
          <FilterSelect value={range} onChange={setRange} label="Range" options={[
            { v: "1", l: "Today" }, { v: "2", l: "Yesterday" }, { v: "7", l: "7 days" }, { v: "30", l: "30 days" },
          ]} />
          <FilterSelect value={periodicity} onChange={setPeriodicity} label="Periodicity" options={[
            { v: "hourly", l: "Hourly" }, { v: "daily", l: "Daily" }, { v: "weekly", l: "Weekly" }, { v: "monthly", l: "Monthly" },
          ]} />
        </div>
        <div className="text-[11px] text-muted-foreground tracking-wider">{breadcrumb}</div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { l: "OEE", v: "78.4%", d: "+2.1%", color: "text-primary" },
          { l: "Availability", v: "86.2%", d: "+0.8%", color: "text-status-running" },
          { l: "Performance", v: "91.0%", d: "-0.4%", color: "text-accent" },
          { l: "Quality", v: "97.8%", d: "+0.2%", color: "text-chart-3" },
          { l: "MTBF", v: "4.8 h", d: "+0.5 h", color: "text-chart-1" },
          { l: "MTTR", v: "22 min", d: "-3 min", color: "text-chart-4" },
        ].map((k) => (
          <div key={k.l} className="rounded-lg border border-border bg-card p-4">
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{k.l}</div>
            <div className={cn("num text-2xl font-semibold mt-1", k.color)}>{k.v}</div>
            <div className="text-[10px] text-muted-foreground mt-1">vs prev <span className="num">{k.d}</span></div>
          </div>
        ))}
      </div>

      {/* OEE Trend */}
      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">OEE / A / P / Q Trend</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[0.5, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="A" stroke="var(--status-running)" fill="var(--status-running)" fillOpacity={0.15} />
                <Area type="monotone" dataKey="P" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} />
                <Area type="monotone" dataKey="Q" stroke="var(--chart-3)" fill="var(--chart-3)" fillOpacity={0.15} />
                <Line type="monotone" dataKey="OEE" stroke="var(--primary)" strokeWidth={2.5} dot={false} />
                <ReferenceLine y={0.75} stroke="var(--accent)" strokeDasharray="4 4" label={{ value: "Target 75%", fontSize: 10, fill: "var(--muted-foreground)" }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Two charts */}
      <div className="grid lg:grid-cols-2 gap-3">
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Production vs Plan</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={pvp}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Good" stackId="a" fill="var(--status-running)" />
                  <Bar dataKey="Rejected" stackId="a" fill="var(--status-down)" />
                  <Bar dataKey="Shortfall" stackId="a" fill="var(--muted)" />
                  <Line type="monotone" dataKey="Plan" stroke="var(--primary)" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Hours Analysis</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ha}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => `${v} min`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Run" stackId="b" fill="var(--status-running)" />
                  <Bar dataKey="PlannedDT" stackId="b" fill="var(--status-warning)" />
                  <Bar dataKey="UnplannedDT" stackId="b" fill="var(--status-down)" />
                  <Bar dataKey="Changeover" stackId="b" fill="var(--status-changeover)" />
                  <Bar dataKey="Idle" stackId="b" fill="var(--muted)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Downtime Pareto */}
      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Downtime Pareto</CardTitle></CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={(() => {
                const sorted = [...downtimePareto].sort((a, b) => b.total - a.total);
                const total = sorted.reduce((s, r) => s + r.total, 0);
                let cum = 0;
                return sorted.map((r) => { cum += r.total; return { ...r, cumPct: +(cum / total * 100).toFixed(1) }; });
              })()} onClick={(e: { activeLabel?: string }) => e?.activeLabel && openDowntimeDrawer(e.activeLabel)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="reason" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} angle={-15} textAnchor="end" height={70} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} label={{ value: "min", angle: -90, position: "insideLeft", fontSize: 10, fill: "var(--muted-foreground)" }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="planned" stackId="x" fill="var(--status-warning)" name="Planned" cursor="pointer" />
                <Bar yAxisId="left" dataKey="unplanned" stackId="x" fill="var(--status-down)" name="Unplanned" cursor="pointer" />
                <Line yAxisId="right" type="monotone" dataKey="cumPct" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} name="Cumulative %" />
                <ReferenceLine yAxisId="right" y={80} stroke="var(--accent)" strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[10px] text-muted-foreground mt-2">Click a bar to see all events in that category.</div>
        </CardContent>
      </Card>

      {/* Rejection Pareto */}
      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Rejection Pareto</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={(() => {
                const total = rejectionPareto.reduce((s, r) => s + r.qty, 0);
                let cum = 0;
                return rejectionPareto.map((r) => { cum += r.qty; return { ...r, cumPct: +(cum / total * 100).toFixed(1) }; });
              })()} onClick={(e: { activeLabel?: string }) => e?.activeLabel && setDrawer({
                open: true, title: `Rejection · ${e.activeLabel}`,
                rows: Array.from({ length: 5 }, (_, i) => ({
                  time: `D-${i} 10:${10 + i * 8}`, machine: "Check Weigher",
                  duration: `${4 + i * 2} units`,
                  reason: e.activeLabel ?? "", loggedBy: "R. Kumar",
                })),
              })}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="reason" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} angle={-15} textAnchor="end" height={70} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Bar yAxisId="left" dataKey="qty" fill="var(--status-down)" name="Units" cursor="pointer" />
                <Line yAxisId="right" type="monotone" dataKey="cumPct" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} name="Cumulative %" />
                <ReferenceLine yAxisId="right" y={80} stroke="var(--accent)" strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Comparison grid */}
      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Plant Comparison</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                {["Plant", "OEE", "A", "P", "Q", "MTBF", "Output"].map((h) => <th key={h} className="py-2 px-3">{h}</th>)}
              </tr></thead>
              <tbody>
                {plantCompare.map((p) => (
                  <tr key={p.name} className="border-t border-border">
                    <td className="py-2 px-3 font-medium">{p.name}</td>
                    {[p.oee, p.a, p.p, p.q].map((v, i) => (
                      <td key={i} className="py-2 px-3"><HeatCell value={v} /></td>
                    ))}
                    <td className="py-2 px-3 num">{p.mtbf} h</td>
                    <td className="py-2 px-3 num">{p.output.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Drawer */}
      <Sheet open={drawer.open} onOpenChange={(o) => setDrawer((d) => ({ ...d, open: o }))}>
        <SheetContent className="w-[480px] sm:max-w-[520px]">
          <SheetHeader><SheetTitle>{drawer.title}</SheetTitle></SheetHeader>
          <div className="mt-4 space-y-2">
            {drawer.rows.map((r, i) => (
              <div key={i} className="rounded-md border border-border bg-card p-3 text-xs">
                <div className="flex items-center justify-between"><span className="num text-muted-foreground">{r.time}</span><span className="num text-foreground">{r.duration}</span></div>
                <div className="font-medium mt-1">{r.machine}</div>
                <div className="text-muted-foreground mt-0.5">{r.reason}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Logged by {r.loggedBy}</div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FilterSelect({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: { v: string; l: string }[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}

function HeatCell({ value }: { value: number }) {
  const color = value >= 0.8 ? "bg-status-running/20 text-status-running" :
                value >= 0.65 ? "bg-status-warning/20 text-status-warning" :
                "bg-status-down/20 text-status-down";
  return <span className={cn("inline-block px-2 py-0.5 rounded num text-xs font-medium", color)}>{pct(value)}</span>;
}

/* ═══════════════════ TAB 3 — RECOMMENDATIONS ═══════════════════ */

function RecommendTab() {
  const [plant, setPlant] = useState("all");
  const [line, setLine] = useState("all");
  const [category, setCategory] = useState<RecCategory | "all">("all");
  const [priority, setPriority] = useState<RecPriority | "all">("all");
  const [states, setStates] = useState<Record<string, "open" | "accepted" | "snoozed" | "dismissed">>({});

  const filtered = RECOMMENDATIONS.filter((r) => {
    if (line !== "all" && r.lineId !== line) return false;
    if (plant !== "all") {
      const ln = PROD_LINES.find((l) => l.id === r.lineId);
      if (!ln?.plant.toLowerCase().startsWith(plant)) return false;
    }
    if (category !== "all" && r.category !== category) return false;
    if (priority !== "all" && r.priority !== priority) return false;
    return true;
  }).sort((a, b) => {
    const order = { high: 0, med: 1, low: 2 };
    if (order[a.priority] !== order[b.priority]) return order[a.priority] - order[b.priority];
    return a.ageMin - b.ageMin;
  });

  const open = filtered.filter((r) => (states[r.id] ?? "open") === "open");
  const high = open.filter((r) => r.priority === "high").length;
  const accepted = Object.values(states).filter((s) => s === "accepted").length;
  const dismissed = Object.values(states).filter((s) => s === "dismissed").length;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-end">
        <FilterSelect value={plant} onChange={setPlant} label="Plant" options={[
          { v: "all", l: "All" }, { v: "pune", l: "Pune" }, { v: "indore", l: "Indore" },
          { v: "nashik", l: "Nashik" }, { v: "mumbai", l: "Mumbai" }, { v: "bangalore", l: "Bangalore" },
        ]} />
        <FilterSelect value={line} onChange={setLine} label="Line" options={[{ v: "all", l: "All" }, ...PROD_LINES.map((l) => ({ v: l.id, l: l.name }))]} />
        <FilterSelect value={priority} onChange={(v) => setPriority(v as RecPriority | "all")} label="Priority" options={[
          { v: "all", l: "All" }, { v: "high", l: "High" }, { v: "med", l: "Med" }, { v: "low", l: "Low" },
        ]} />
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground">Category</span>
          <div className="flex flex-wrap gap-1.5">
            <CategoryChip active={category === "all"} onClick={() => setCategory("all")} label="All" color="var(--muted-foreground)" />
            {(Object.keys(REC_CATEGORY_META) as RecCategory[]).map((k) => (
              <CategoryChip key={k} active={category === k} onClick={() => setCategory(k)}
                label={`${REC_CATEGORY_META[k].emoji} ${REC_CATEGORY_META[k].label}`} color={REC_CATEGORY_META[k].color} />
            ))}
          </div>
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { l: "Open", v: String(open.length), c: "text-primary" },
          { l: "High Priority", v: String(high), c: "text-status-down" },
          { l: "Accepted Today", v: `${accepted} (68%)`, c: "text-status-running" },
          { l: "Dismissed Today", v: String(dismissed || 5), c: "text-muted-foreground" },
          { l: "Predicted Savings", v: "₹14,200", c: "text-accent" },
          { l: "Avg Time to Action", v: "8 min", c: "text-chart-3" },
        ].map((k) => (
          <div key={k.l} className="rounded-lg border border-border bg-card p-4">
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{k.l}</div>
            <div className={cn("num text-xl font-semibold mt-1", k.c)}>{k.v}</div>
          </div>
        ))}
      </div>

      {/* Feed */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <Card className="bg-surface"><CardContent className="py-10 text-center text-sm text-muted-foreground">
            No recommendations match the filters.
          </CardContent></Card>
        )}
        {filtered.map((r) => (
          <RecommendationCard key={r.id} rec={r} state={states[r.id] ?? "open"}
            onAction={(s) => setStates((prev) => ({ ...prev, [r.id]: s }))} />
        ))}
      </div>
    </div>
  );
}

function CategoryChip({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color: string }) {
  return (
    <button onClick={onClick}
      className={cn("h-8 px-3 rounded-full border text-xs font-medium transition",
        active ? "border-primary/60 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40")}
      style={active ? { boxShadow: `inset 0 0 0 1px ${color}` } : undefined}>
      {label}
    </button>
  );
}

function RecommendationCard({ rec, state, onAction }: { rec: Recommendation; state: "open" | "accepted" | "snoozed" | "dismissed"; onAction: (s: typeof state) => void }) {
  const [openTriggers, setOpenTriggers] = useState(true);
  const [openWhy, setOpenWhy] = useState(false);
  const [dismissReason, setDismissReason] = useState("");
  const [showDismiss, setShowDismiss] = useState(false);
  const meta = REC_CATEGORY_META[rec.category];

  const prClass = rec.priority === "high" ? "bg-status-down/15 text-status-down border-status-down/40"
                : rec.priority === "med" ? "bg-status-warning/15 text-status-warning border-status-warning/40"
                : "bg-muted text-muted-foreground border-border";

  const stateBadge = state === "accepted" ? <Badge className="bg-status-running/15 text-status-running border-status-running/40" variant="outline"><CheckCircle2 className="size-3 mr-1" />Accepted · awaiting outcome</Badge>
                   : state === "snoozed" ? <Badge variant="outline" className="bg-status-warning/15 text-status-warning border-status-warning/40"><Clock className="size-3 mr-1" />Snoozed 15 min</Badge>
                   : state === "dismissed" ? <Badge variant="outline"><X className="size-3 mr-1" />Dismissed</Badge>
                   : null;

  return (
    <Card className="bg-card overflow-hidden">
      <div className="flex">
        <div className="w-1 shrink-0" style={{ background: meta.color }} />
        <div className="flex-1 p-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[10px] tracking-wider uppercase" style={{ borderColor: meta.color, color: meta.color }}>
                {meta.emoji} {meta.label}
              </Badge>
              <Badge variant="outline" className={cn("text-[10px] tracking-wider uppercase", prClass)}>{rec.priority}</Badge>
              {stateBadge}
            </div>
            <span className="text-[11px] text-muted-foreground num">{rec.ageMin} min ago</span>
          </div>

          <div className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">
            {rec.lineName} · {rec.machine}
          </div>

          <div className="mt-2 rounded-md border border-border bg-surface/50 p-3">
            <div className="font-medium text-sm">{rec.title}</div>
            <div className="text-xs text-muted-foreground mt-1">{rec.body}</div>
          </div>

          <Collapsible open={openTriggers} onOpenChange={setOpenTriggers} className="mt-3">
            <CollapsibleTrigger asChild>
              <button className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                {openTriggers ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />} Triggered by
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-1.5">
              {rec.triggers.map((t, i) => (
                <div key={i} className="flex items-center justify-between text-xs gap-2">
                  <span className="text-muted-foreground min-w-0 truncate">{t.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="num font-medium">{t.value}</span>
                    {t.spec && <span className="text-[10px] text-muted-foreground">{t.spec}</span>}
                    <Sparkline data={t.trend} className="w-20 h-6" />
                  </div>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>

          <div className="mt-3 flex items-center justify-between text-xs flex-wrap gap-2">
            <div className="text-muted-foreground">
              Estimated impact: <span className="num text-foreground">{rec.impact.units} units</span>
              {rec.impact.inr > 0 && <> · <span className="num text-status-running">{fmtINR(rec.impact.inr)}</span></>}
            </div>
            <button className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground" onClick={() => setOpenWhy((o) => !o)}>
              <Info className="size-3" /> Why
            </button>
          </div>

          {openWhy && (
            <div className="mt-2 rounded-md border border-dashed border-border bg-surface/40 p-2 text-[11px] text-muted-foreground font-mono">
              <div className="text-foreground/80 mb-1">{rec.id}</div>
              {rec.rule}
            </div>
          )}

          {state === "open" && !showDismiss && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onAction("accepted")} className="bg-primary text-primary-foreground"><Sparkles className="size-3 mr-1" /> Accept & Apply</Button>
              <Button size="sm" variant="outline" onClick={() => onAction("snoozed")}><Clock className="size-3 mr-1" /> Snooze 15 min</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowDismiss(true)}><X className="size-3 mr-1" /> Dismiss with reason</Button>
            </div>
          )}

          {showDismiss && state === "open" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Select value={dismissReason} onValueChange={setDismissReason}>
                <SelectTrigger className="h-8 w-56 text-xs"><SelectValue placeholder="Reason for dismissing..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="na">Not applicable</SelectItem>
                  <SelectItem value="false">False alarm</SelectItem>
                  <SelectItem value="handled">Already handled</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" variant="destructive" disabled={!dismissReason} onClick={() => { onAction("dismissed"); setShowDismiss(false); }}>Confirm</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowDismiss(false)}>Cancel</Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
