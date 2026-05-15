import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AIRecommendations } from "@/components/AIRecommendations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  PLANTS, LINES, MACHINES, PLAN, REJECTION_REASONS, REJECTION_EVENTS,
  lineById, machineById, plantById,
} from "@/lib/mock-data";
import { ChevronRight, Activity, Save, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const rejectionSearch = z.object({
  plant: z.string().optional(),
  line: z.string().optional(),
  machine: z.string().optional(),
});

export const Route = createFileRoute("/rejection")({
  head: () => ({ meta: [{ title: "Rejection Logger — FMCG MES" }] }),
  validateSearch: rejectionSearch,
  component: RejectionPage,
});

const fmtTime = (t: string) =>
  new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }).replace(",", " ·");

interface ProdEvent {
  id: string;
  machineId: string;
  startTime: string;
  endTime: string;
  sku: string;
  batchNo: string;
  produced: number;
  rejected: number;
  reason: string | null;
}

/**
 * Deterministic synthetic production events per machine from PLAN data,
 * with actual REJECTION_EVENTS seeded into the matching event windows so the
 * totals shown here reconcile with the per-machine totals on the Quality dashboard.
 */
function productionEventsFor(machineId: string): ProdEvent[] {
  const m = machineById(machineId);
  if (!m) return [];
  const plans = PLAN.filter((p) => p.lineId === m.lineId && p.status !== "scheduled");
  const evts: ProdEvent[] = [];
  plans.forEach((p, pi) => {
    const start = +new Date(p.startTime);
    const end = +new Date(p.endTime);
    const span = Math.max(end - start, 60 * 60_000);
    const segs = 4;
    const segDur = span / segs;
    const perSeg = Math.round(p.actualQty / segs);
    for (let i = 0; i < segs; i++) {
      const seed = (pi * 7 + i * 3 + machineId.length) % 9;
      evts.push({
        id: `${p.id}-${machineId}-${i}`,
        machineId,
        startTime: new Date(start + i * segDur).toISOString(),
        endTime: new Date(start + (i + 1) * segDur).toISOString(),
        sku: p.sku,
        batchNo: p.batchNo,
        produced: perSeg + seed * 3,
        rejected: 0,
        reason: null,
      });
    }
  });

  // Seed real rejections from REJECTION_EVENTS onto the production event whose
  // window contains the rejection timestamp. Any rejection that doesn't fall
  // inside a synthesized window becomes a standalone row so totals reconcile.
  const machineRejections = REJECTION_EVENTS.filter((r) => r.machineId === machineId);
  for (const rej of machineRejections) {
    const rejTime = +new Date(rej.time);
    const target = evts.find((e) => {
      const s = +new Date(e.startTime);
      const en = +new Date(e.endTime);
      return rejTime >= s && rejTime < en;
    });
    if (target) {
      target.rejected += rej.qty;
      // First rejection assigns the reason; later collisions add qty but keep the original reason.
      if (!target.reason) target.reason = rej.reason;
    } else {
      // Orphan rejection (outside any plan window) — surface it as its own row
      const fallbackPlan = plans[0];
      evts.push({
        id: `rej-${rej.id}`,
        machineId,
        startTime: rej.time,
        endTime: new Date(rejTime + 30 * 60_000).toISOString(),
        sku: fallbackPlan?.sku ?? "—",
        batchNo: fallbackPlan?.batchNo ?? "—",
        produced: 0,
        rejected: rej.qty,
        reason: rej.reason,
      });
    }
  }

  return evts.sort((a, b) => +new Date(b.startTime) - +new Date(a.startTime));
}

function RejectionPage() {
  const initialLoading = useInitialLoad(500);
  const search = Route.useSearch();

  // Hydrate filter state from URL search params if they identify valid entities.
  const initialPlant = search.plant && PLANTS.some((p) => p.id === search.plant) ? search.plant : "all";
  const initialLine = (() => {
    if (!search.line) return "all";
    const l = LINES.find((ln) => ln.id === search.line);
    if (!l) return "all";
    if (initialPlant !== "all" && l.plantId !== initialPlant) return "all";
    return search.line;
  })();
  const initialMachine = (() => {
    if (!search.machine) return "";
    const m = MACHINES.find((mc) => mc.id === search.machine);
    if (!m) return "";
    if (initialLine !== "all" && m.lineId !== initialLine) return "";
    return search.machine;
  })();

  const [plant, setPlant] = useState<string>(initialPlant);
  const [line, setLine] = useState<string>(initialLine);
  const [machine, setMachine] = useState<string>(initialMachine);

  const linesForPlant = useMemo(
    () => (plant === "all" ? LINES : LINES.filter((l) => l.plantId === plant)),
    [plant],
  );
  const machinesForLine = useMemo(() => {
    const lineIds = line !== "all" ? [line] : linesForPlant.map((l) => l.id);
    return MACHINES.filter((m) => lineIds.includes(m.lineId));
  }, [line, linesForPlant]);

  // Default machine: first available
  useEffect(() => {
    if (!machine || !machinesForLine.find((m) => m.id === machine)) {
      setMachine(machinesForLine[0]?.id ?? "");
    }
  }, [machinesForLine, machine]);

  const baseEvents = useMemo(() => (machine ? productionEventsFor(machine) : []), [machine]);
  const [edits, setEdits] = useState<Record<string, { rejected: number; reason: string }>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    if (!machine) return;
    setLoadingEvents(true);
    setExpanded(null);
    const t = setTimeout(() => setLoadingEvents(false), 700);
    return () => clearTimeout(t);
  }, [machine]);

  const events = useMemo(
    () => baseEvents.map((e) => {
      const ed = edits[e.id];
      return ed ? { ...e, rejected: ed.rejected, reason: ed.reason || null } : e;
    }),
    [baseEvents, edits],
  );

  const totals = useMemo(() => {
    const produced = events.reduce((s, e) => s + e.produced, 0);
    const rejected = events.reduce((s, e) => s + e.rejected, 0);
    const pending = events.filter((e) => e.rejected > 0 && !e.reason).length;
    const yieldPct = produced > 0 ? (1 - rejected / produced) * 100 : 0;
    return { produced, rejected, pending, yieldPct };
  }, [events]);

  const m = machineById(machine);
  const l = m ? lineById(m.lineId) : null;
  const p = l ? plantById(l.plantId) : null;

  const updateRow = (id: string, patch: Partial<{ rejected: number; reason: string }>) => {
    setEdits((prev) => {
      const cur = prev[id] ?? { rejected: baseEvents.find((e) => e.id === id)?.rejected ?? 0, reason: baseEvents.find((e) => e.id === id)?.reason ?? "" };
      return { ...prev, [id]: { ...cur, ...patch } };
    });
  };

  const saveRow = (id: string) => {
    const ev = events.find((e) => e.id === id);
    if (!ev) return;
    if (ev.rejected <= 0) { toast.error("Enter a rejection quantity"); return; }
    if (!ev.reason) { toast.error("Select a reason"); return; }
    if (ev.rejected > ev.produced) { toast.error("Rejected cannot exceed produced"); return; }
    toast.success(`${ev.rejected} units logged · ${ev.reason}`);
  };

  if (initialLoading) return <PageSkeleton kpis={0} rows={6} />;

  return (
    <div className="p-6 space-y-6">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Data Logger</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Rejection Logger</h1>
      </div>

      {/* Filters + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4">
        <Card className="bg-surface">
          <CardContent className="pt-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Plant">
                <Select value={plant} onValueChange={(v) => { setPlant(v); setLine("all"); setMachine(""); }}>
                  <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Plants</SelectItem>
                    {PLANTS.map((pp) => <SelectItem key={pp.id} value={pp.id}>{pp.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Line">
                <Select value={line} onValueChange={(v) => { setLine(v); setMachine(""); }}>
                  <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Lines</SelectItem>
                    {linesForPlant.map((ll) => <SelectItem key={ll.id} value={ll.id}>{ll.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Machine">
                <Select value={machine} onValueChange={setMachine}>
                  <SelectTrigger className="h-10"><SelectValue placeholder="Select machine" /></SelectTrigger>
                  <SelectContent>
                    {machinesForLine.map((mm) => <SelectItem key={mm.id} value={mm.id}>{mm.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-surface">
          <CardContent className="pt-5">
            <div className="overflow-hidden rounded-md border border-border">
              <table className="text-xs">
                <tbody className="[&_td]:px-4 [&_td]:py-2 [&_td]:border-b [&_td]:border-border [&_tr:last-child_td]:border-b-0 [&_td]:tabular-nums">
                  <SumRow label="Produced"  value={totals.produced.toLocaleString()} color="text-foreground" />
                  <SumRow label="Rejected"  value={totals.rejected.toLocaleString()} color="text-status-down" />
                  <SumRow label="Yield"     value={`${totals.yieldPct.toFixed(1)}%`} color="text-status-running" bold />
                  <SumRow label="Pending Reasons" value={totals.pending} color="text-status-warning" />
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Machine context */}
      {m && (
        <div className="flex items-center gap-3 text-sm">
          <div className="text-muted-foreground">{p?.name}</div>
          <ChevronRight className="size-3 text-muted-foreground" />
          <div className="text-muted-foreground">{l?.name}</div>
          <ChevronRight className="size-3 text-muted-foreground" />
          <div className="font-medium">{m.name}</div>
          <Badge variant="outline" className="ml-2 text-[10px] uppercase tracking-wider">{m.type}</Badge>
        </div>
      )}

      {/* AI Recommendations — context-aware */}
      <AIRecommendations
        kind="rejection"
        plantId={plant !== "all" ? plant : undefined}
        lineId={line !== "all" ? line : undefined}
        machineId={machine || undefined}
      />

      {/* Events table */}
      <Card className="bg-surface">
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <CardTitle className="text-sm">Production Events · {m?.name ?? "—"}</CardTitle>
          <div className="text-[11px] text-muted-foreground">Click a row to inspect parameter timeseries during the event</div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm border-collapse">
              <colgroup>
                <col className="w-10" />
                <col className="w-12" />
                <col className="w-36" />
                <col className="w-36" />
                <col />
                <col className="w-24" />
                <col className="w-28" />
                <col />
                <col className="w-28" />
              </colgroup>
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground bg-muted/40">
                <tr className="[&_th]:px-3 [&_th]:py-2.5 [&_th]:font-medium [&_th]:border-b [&_th]:border-border">
                  <th className="text-left"></th>
                  <th className="text-left">Sr</th>
                  <th className="text-left">Event ST</th>
                  <th className="text-left">Event ET</th>
                  <th className="text-left">SKU / Batch</th>
                  <th className="text-right">Produced</th>
                  <th className="text-right">Rejection Qty</th>
                  <th className="text-left">Reason</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loadingEvents && <TableRowsSkeleton rows={6} />}
                {!loadingEvents && events.length === 0 && (
                  <tr><td colSpan={9} className="py-10 text-center text-muted-foreground text-sm">Select a machine to view production events.</td></tr>
                )}
                {!loadingEvents && events.map((e, idx) => {
                  const isExp = expanded === e.id;
                  const filled = e.rejected > 0 && !!e.reason;
                  return (
                    <Fragment key={e.id}>
                      <tr
                        className={`border-b border-border/60 last:border-0 hover:bg-muted/30 cursor-pointer align-middle transition-colors ${isExp ? "bg-muted/40" : ""}`}
                        onClick={() => setExpanded(isExp ? null : e.id)}
                      >
                        <td className="px-3 py-3"><ChevronRight className={`size-4 text-muted-foreground transition-transform ${isExp ? "rotate-90" : ""}`} /></td>
                        <td className="px-3 py-3 mono text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="px-3 py-3 mono text-xs whitespace-nowrap">{fmtTime(e.startTime)}</td>
                        <td className="px-3 py-3 mono text-xs whitespace-nowrap">{fmtTime(e.endTime)}</td>
                        <td className="px-3 py-3">
                          <div className="font-medium leading-tight">{e.sku}</div>
                          <div className="text-[10px] text-muted-foreground mono mt-0.5">{e.batchNo}</div>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums font-medium">{e.produced.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right" onClick={(ev) => ev.stopPropagation()}>
                          <Input
                            type="number"
                            min={0}
                            value={e.rejected || ""}
                            onChange={(ev) => updateRow(e.id, { rejected: Number(ev.target.value) || 0 })}
                            placeholder="0"
                            className="h-8 text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-3" onClick={(ev) => ev.stopPropagation()}>
                          <Select value={e.reason ?? ""} onValueChange={(v) => updateRow(e.id, { reason: v })}>
                            <SelectTrigger className="h-8"><SelectValue placeholder="Select reason" /></SelectTrigger>
                            <SelectContent>
                              {REJECTION_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-3 py-3 text-right" onClick={(ev) => ev.stopPropagation()}>
                          <Button size="sm" variant={filled ? "default" : "outline"} onClick={() => saveRow(e.id)}>
                            <Save className="size-3 mr-1" /> Log
                          </Button>
                        </td>
                      </tr>
                      {isExp && (
                        <tr className="bg-background/40 border-b border-border">
                          <td colSpan={9} className="p-0">
                            <ExpandedPane event={e} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function SumRow({ label, value, color, bold }: { label: string; value: ReactNode; color: string; bold?: boolean }) {
  return (
    <tr>
      <td className="text-muted-foreground pr-8">{label}</td>
      <td className={`text-right ${color} ${bold ? "font-bold text-base" : "font-semibold"}`}>{value}</td>
    </tr>
  );
}

function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-border/60 last:border-0 animate-in fade-in duration-200">
          <td className="px-3 py-3"><Skeleton className="h-4 w-4" /></td>
          <td className="px-3 py-3"><Skeleton className="h-3 w-4" /></td>
          <td className="px-3 py-3"><Skeleton className="h-3 w-24" /></td>
          <td className="px-3 py-3"><Skeleton className="h-3 w-24" /></td>
          <td className="px-3 py-3 space-y-1.5"><Skeleton className="h-3 w-32" /><Skeleton className="h-2.5 w-20" /></td>
          <td className="px-3 py-3"><Skeleton className="h-3 w-12 ml-auto" /></td>
          <td className="px-3 py-3"><Skeleton className="h-8 w-20 ml-auto" /></td>
          <td className="px-3 py-3"><Skeleton className="h-8 w-full" /></td>
          <td className="px-3 py-3"><Skeleton className="h-8 w-16 ml-auto" /></td>
        </tr>
      ))}
    </>
  );
}

function ExpandedPane({ event }: { event: ProdEvent }) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, [event.id]);
  if (loading) return <ChartsSkeleton />;
  return <ParameterCharts event={event} />;
}

function ChartsSkeleton() {
  return (
    <div className="p-5 border-t border-border space-y-4 animate-in fade-in duration-200">
      <Skeleton className="h-3 w-72" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-md border border-border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-32 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Synthetic timeseries for each parameter during the event window */
function ParameterCharts({ event }: { event: ProdEvent }) {
  const m = machineById(event.machineId);
  if (!m) return null;
  const params = m.parameters.length ? m.parameters : [
    { name: "Speed", value: "85", unit: "/min", spec: "80-95", ok: true },
    { name: "Temperature", value: "62", unit: "°C", spec: "55-65", ok: true },
    { name: "Pressure", value: "4.2", unit: "bar", spec: "4-5", ok: true },
    { name: "Vibration", value: "2.1", unit: "mm/s", spec: "<3", ok: true },
  ];
  const startMs = +new Date(event.startTime);
  const endMs = +new Date(event.endTime);
  const N = 36;

  return (
    <div className="p-5 border-t border-border space-y-4 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
          <Activity className="size-3.5" /> Process parameter timeseries · {m.name}
        </div>
        <div className="text-[11px] text-muted-foreground mono">
          {fmtTime(event.startTime)} → {fmtTime(event.endTime)}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {params.map((p, idx) => {
          const baseStr = String(p.value).replace(/[^\d.\-]/g, "");
          const base = parseFloat(baseStr) || 50;
          const wobble = base * 0.05;
          const drift = p.ok ? 0 : base * 0.12;
          const series = Array.from({ length: N }, (_, i) => {
            const t = i / (N - 1);
            const v = base + Math.sin(i * 0.6 + idx) * wobble + Math.cos(i * 0.3) * wobble * 0.6 - drift * t;
            return +v.toFixed(2);
          });
          const min = Math.min(...series);
          const max = Math.max(...series);
          const last = series[series.length - 1];
          return (
            <div key={p.name} className="rounded-md border border-border bg-background p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-[10px] text-muted-foreground mono">spec {p.spec} {p.unit}</div>
                </div>
                <div className="text-right">
                  <div className={`mono text-lg font-semibold tabular-nums ${p.ok ? "text-status-running" : "text-status-warning"}`}>{last}{p.unit}</div>
                  <div className="text-[10px] text-muted-foreground">{p.ok ? "in spec" : "drift"}</div>
                </div>
              </div>
              <LineChart series={series} min={min} max={max} ok={p.ok} unit={p.unit} startMs={startMs} endMs={endMs} />
            </div>
          );
        })}
      </div>

      {params.some((p) => !p.ok) && (
        <div className="flex items-start gap-2 rounded-md border border-status-warning/40 bg-status-warning/10 p-3">
          <AlertTriangle className="size-4 text-status-warning shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-medium text-status-warning">Parameter drift detected</div>
            <div className="text-muted-foreground mt-0.5">
              Drift on <span className="text-foreground font-medium">{params.filter((p) => !p.ok).map((p) => p.name).join(", ")}</span> during this run — likely root cause for rejections.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LineChart({ series, min, max, ok, unit, startMs, endMs }: { series: number[]; min: number; max: number; ok: boolean; unit: string; startMs: number; endMs: number }) {
  const W = 600, H = 140, P = 24;
  const range = Math.max(max - min, 0.0001);
  const pad = range * 0.15;
  const yMin = min - pad, yMax = max + pad;
  const yRange = yMax - yMin;
  const x = (i: number) => P + (i / (series.length - 1)) * (W - P * 2);
  const y = (v: number) => P + (1 - (v - yMin) / yRange) * (H - P * 2);
  const line = series.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(series.length - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z`;
  const stroke = ok ? "var(--status-running)" : "var(--status-warning)";
  const ticks = 4;
  const fmtAxisTime = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32">
      {Array.from({ length: ticks + 1 }).map((_, i) => {
        const yy = P + (i / ticks) * (H - P * 2);
        const v = yMax - (i / ticks) * yRange;
        return (
          <g key={i}>
            <line x1={P} x2={W - P} y1={yy} y2={yy} stroke="currentColor" strokeOpacity="0.08" />
            <text x={P - 4} y={yy + 3} textAnchor="end" className="fill-muted-foreground" style={{ fontSize: 9 }}>
              {v.toFixed(v < 10 ? 1 : 0)}{unit}
            </text>
          </g>
        );
      })}
      {[0, 0.5, 1].map((t, i) => {
        const xx = P + t * (W - P * 2);
        return (
          <text key={i} x={xx} y={H - 6} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 9 }}>
            {fmtAxisTime(startMs + t * (endMs - startMs))}
          </text>
        );
      })}
      <defs>
        <linearGradient id={`g-${ok ? "ok" : "warn"}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#g-${ok ? "ok" : "warn"})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(series.length - 1)} cy={y(series[series.length - 1])} r="3" fill={stroke} />
    </svg>
  );
}
