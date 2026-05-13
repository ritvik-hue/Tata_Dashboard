import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/StatusPill";
import { RejectionModal } from "@/components/RejectionModal";
import { MACHINES, REJECTION_EVENTS, lineById, machineById, type Machine } from "@/lib/mock-data";
import { Plus } from "lucide-react";

export const Route = createFileRoute("/rejection")({
  head: () => ({ meta: [{ title: "Rejection Logger — FMCG MES" }] }),
  component: RejectionPage,
});

function fmt(t: string) { return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

function RejectionPage() {
  const [active, setActive] = useState<Machine | null>(null);
  const events = useMemo(() => [...REJECTION_EVENTS].sort((a, b) => +new Date(b.time) - +new Date(a.time)), []);
  const totals = events.reduce((acc, e) => { acc[e.category] += e.qty; return acc; }, { scrap: 0, rework: 0 });

  return (
    <div className="p-6 space-y-6">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Data Logger</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Rejection Logger</h1>
        <p className="text-sm text-muted-foreground mt-1">Log rejections per machine — quantity, reason and disposition (scrap or rework)</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Scrap Today" value={totals.scrap} accent="text-status-down" />
        <Stat label="Rework Today" value={totals.rework} accent="text-status-warning" />
        <Stat label="Events Logged" value={events.length} accent="text-primary" />
        <Stat label="Machines Online" value={MACHINES.filter((m) => m.status === "running").length} accent="text-status-running" />
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Production Machines · Click to log rejection</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {MACHINES.map((m) => (
              <div key={m.id} className="rounded-md border border-border bg-card p-3 hover:border-primary/60 transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-muted-foreground truncate">{lineById(m.lineId)?.name}</div>
                    <div className="text-sm font-medium leading-tight truncate">{m.name}</div>
                  </div>
                  <StatusPill status={m.status} />
                </div>
                <Button size="sm" variant="outline" className="w-full mt-3" onClick={() => setActive(m)}>
                  <Plus className="size-3 mr-1" /> Log Rejection
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Rejections</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium">Time</th>
                  <th className="text-left py-2 font-medium">Machine</th>
                  <th className="text-left py-2 font-medium">Stage</th>
                  <th className="text-right py-2 font-medium">Qty</th>
                  <th className="text-left py-2 font-medium">Reason</th>
                  <th className="text-left py-2 font-medium">Category</th>
                  <th className="text-left py-2 font-medium">Logged by</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5 mono text-xs">{fmt(e.time)}</td>
                    <td className="py-2.5 font-medium">{machineById(e.machineId)?.name}</td>
                    <td className="py-2.5 text-muted-foreground">{e.stage}</td>
                    <td className="py-2.5 text-right num">{e.qty}</td>
                    <td className="py-2.5">{e.reason}</td>
                    <td className="py-2.5">
                      <Badge variant="outline" className={e.category === "scrap"
                        ? "bg-status-down/10 text-status-down border-status-down/30 uppercase text-[10px] tracking-wider"
                        : "bg-status-warning/10 text-status-warning border-status-warning/30 uppercase text-[10px] tracking-wider"}>
                        {e.category}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-muted-foreground text-xs">{e.loggedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <RejectionModal machine={active} open={!!active} onClose={() => setActive(null)} />
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <Card className="bg-surface">
      <CardContent className="pt-5">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
        <div className={`num text-3xl font-semibold mt-1 ${accent}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
