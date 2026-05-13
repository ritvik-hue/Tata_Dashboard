import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/StatusPill";
import { BPRS, MACHINES, PLANTS, LINES, machineById, lineById } from "@/lib/mock-data";
import { ChevronRight, ArrowLeft, CircleCheck, CircleAlert, Clock } from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/bpr")({
  head: () => ({ meta: [{ title: "BPR Timeline — FMCG MES" }] }),
  component: BPRPage,
});

function fmt(t: string) { return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

function BPRPage() {
  const loading = useInitialLoad(500);
  const [plantId, setPlantId] = useState(PLANTS[0].id);
  const [activeBprId, setActiveBprId] = useState<string | null>(null);
  const [drillMachineId, setDrillMachineId] = useState<string | null>(null);

  const plantLines = LINES.filter((l) => l.plantId === plantId);
  const plantBprs = useMemo(() => BPRS.filter((b) => plantLines.some((l) => l.id === b.lineId)), [plantId]);
  const activeBpr = activeBprId ? BPRS.find((b) => b.id === activeBprId) : plantBprs[0];

  if (drillMachineId && activeBpr) {
    return <MachineTimeline machineId={drillMachineId} bprId={activeBpr.id} onBack={() => setDrillMachineId(null)} />;
  }

  if (loading) return <PageSkeleton kpis={0} rows={6} />;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Batch Production Record</div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">BPR Timeline</h1>
          <p className="text-sm text-muted-foreground mt-1">Active BPRs by plant and product · double-click a machine for its timeline</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={plantId} onValueChange={setPlantId}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>{PLANTS.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Left: line flow / BPR list */}
        <Card className="bg-surface col-span-12 lg:col-span-4">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Active BPRs · Line Flow</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {plantBprs.map((b) => {
              const line = lineById(b.lineId);
              const isActive = b.id === activeBpr?.id;
              return (
                <button
                  key={b.id}
                  onClick={() => setActiveBprId(b.id)}
                  className={`w-full text-left rounded-md border p-3 transition ${isActive ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground">{line?.name} · {b.product}</div>
                      <div className="text-sm font-semibold mono mt-0.5">{b.batchNo}</div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </div>
                  {/* Mini line flow */}
                  <div className="mt-3 flex items-center gap-1 overflow-x-auto">
                    {b.machines.map((mid, i) => {
                      const m = machineById(mid);
                      if (!m) return null;
                      const tone = m.status === "running" ? "bg-status-running"
                        : m.status === "down" ? "bg-status-down"
                        : m.status === "warning" ? "bg-status-warning"
                        : m.status === "changeover" ? "bg-status-changeover" : "bg-status-idle";
                      return (
                        <div key={mid} className="flex items-center gap-1 shrink-0">
                          <span title={m.name} className={`block size-2 rounded-full ${tone}`} />
                          {i < b.machines.length - 1 && <span className="block w-3 h-px bg-border" />}
                        </div>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Right: BPR detail */}
        <div className="col-span-12 lg:col-span-8 space-y-4">
          {activeBpr && (
            <>
              <Card className="bg-surface">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-sm">BPR Header</CardTitle>
                      <div className="text-lg font-semibold mono mt-1">{activeBpr.batchNo}</div>
                    </div>
                    <Badge variant="outline" className="bg-status-running/10 text-status-running border-status-running/30 uppercase tracking-wider">{activeBpr.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <Field label="Product" value={activeBpr.product} />
                    <Field label="SKU" value={activeBpr.sku} mono />
                    <Field label="Line" value={lineById(activeBpr.lineId)?.name ?? ""} />
                    <Field label="Operator" value={activeBpr.operator} />
                    <Field label="Supervisor" value={activeBpr.supervisor} />
                    <Field label="Started" value={fmt(activeBpr.startTime)} mono />
                    <Field label="Target" value={activeBpr.targetQty.toLocaleString()} mono />
                    <Field label="Actual" value={activeBpr.actualQty.toLocaleString()} mono />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-surface">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Machine Line Flow · Click to log · Double-click to drill in</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex items-stretch gap-2 overflow-x-auto pb-2">
                    {activeBpr.machines.map((mid, i) => {
                      const m = machineById(mid);
                      if (!m) return null;
                      return (
                        <div key={mid} className="flex items-center gap-2 shrink-0">
                          <button
                            onDoubleClick={() => setDrillMachineId(mid)}
                            className="w-44 text-left rounded-md border border-border bg-card p-3 hover:border-primary/60 transition"
                          >
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Step {i + 1} · {m.type}</div>
                            <div className="text-sm font-medium leading-tight mt-1">{m.name}</div>
                            <div className="mt-2"><StatusPill status={m.status} /></div>
                          </button>
                          {i < activeBpr.machines.length - 1 && <ChevronRight className="size-4 text-muted-foreground shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-surface">
                <CardHeader className="pb-2"><CardTitle className="text-sm">BPR Step Register · CCP Sign-off</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        <tr className="border-b border-border">
                          <th className="text-left py-2 font-medium">#</th>
                          <th className="text-left py-2 font-medium">Process</th>
                          <th className="text-left py-2 font-medium">Cat</th>
                          <th className="text-left py-2 font-medium">CCP</th>
                          <th className="text-left py-2 font-medium">Checked</th>
                          <th className="text-left py-2 font-medium">Spec</th>
                          <th className="text-left py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeBpr.steps.map((s) => (
                          <tr key={s.step} className="border-b border-border/60 last:border-0">
                            <td className="py-2.5 mono">{s.step}</td>
                            <td className="py-2.5 font-medium">{s.process}</td>
                            <td className="py-2.5 text-muted-foreground">{s.cat}</td>
                            <td className="py-2.5">{s.ccp ? <Badge variant="outline" className="bg-accent/10 text-accent border-accent/30">CCP</Badge> : <span className="text-muted-foreground">—</span>}</td>
                            <td className="py-2.5">{s.checked}</td>
                            <td className="py-2.5 text-muted-foreground">{s.spec}</td>
                            <td className="py-2.5">
                              {s.status === "ok" && <span className="inline-flex items-center gap-1 text-status-running text-xs"><CircleCheck className="size-3.5" /> Signed {s.signedBy ? `· ${s.signedBy}` : ""}</span>}
                              {s.status === "pending" && <span className="inline-flex items-center gap-1 text-muted-foreground text-xs"><Clock className="size-3.5" /> Pending</span>}
                              {s.status === "alert" && <span className="inline-flex items-center gap-1 text-status-down text-xs"><CircleAlert className="size-3.5" /> Alert</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 font-medium ${mono ? "mono text-sm" : ""}`}>{value}</div>
    </div>
  );
}

function MachineTimeline({ machineId, bprId, onBack }: { machineId: string; bprId: string; onBack: () => void }) {
  const m = machineById(machineId);
  if (!m) return null;
  const events = [
    { t: "06:00", type: "Start", desc: "Operator login · setpoints loaded", tone: "bg-status-running" },
    { t: "06:42", type: "Param", desc: "Temp 92°C · within spec", tone: "bg-status-running" },
    { t: "07:15", type: "Alert", desc: "Vibration high — auto-cleared in 3 min", tone: "bg-status-warning" },
    { t: "08:30", type: "Reject", desc: "Check weigher reject 0.4%", tone: "bg-status-warning" },
    { t: "09:10", type: "Stop",  desc: "Planned changeover handover", tone: "bg-status-changeover" },
    { t: "09:35", type: "Start", desc: "New SKU run begins", tone: "bg-status-running" },
  ];
  return (
    <div className="p-6 space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4 mr-1" /> Back to BPR</Button>
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Machine Timeline · {bprId}</div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">{m.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">{lineById(m.lineId)?.name} · {m.type} {m.ccp ? "· CCP" : ""}</p>
        </div>
        <StatusPill status={m.status} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPI label="OEE" value={`${(m.oee * 100).toFixed(1)}%`} />
        <KPI label="Availability" value={`${(m.availability * 100).toFixed(1)}%`} />
        <KPI label="Performance" value={`${(m.performance * 100).toFixed(1)}%`} />
        <KPI label="Quality" value={`${(m.quality * 100).toFixed(1)}%`} />
      </div>

      {m.parameters.length > 0 && (
        <Card className="bg-surface">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Live Parameters</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {m.parameters.map((p, i) => (
                <div key={i} className={`rounded-md border p-3 ${p.ok ? "border-border bg-card" : "border-status-down/40 bg-status-down/5"}`}>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{p.name}</div>
                  <div className={`num text-2xl font-semibold mt-1 ${p.ok ? "" : "text-status-down"}`}>{p.value}<span className="text-xs text-muted-foreground ml-1">{p.unit}</span></div>
                  <div className="text-[11px] text-muted-foreground">spec: {p.spec}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Event Timeline</CardTitle></CardHeader>
        <CardContent>
          <ol className="relative border-l border-border ml-3 space-y-4 pt-2">
            {events.map((e, i) => (
              <li key={i} className="ml-4">
                <span className={`absolute -left-1.5 size-3 rounded-full ${e.tone} ring-4 ring-background`} />
                <div className="flex items-baseline gap-3">
                  <span className="mono text-xs text-muted-foreground w-12">{e.t}</span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{e.type}</span>
                </div>
                <div className="mt-0.5 text-sm">{e.desc}</div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

function KPI({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface p-4">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="num text-2xl font-semibold mt-1 text-primary">{value}</div>
    </div>
  );
}
