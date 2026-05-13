import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DOWNTIME_EVENTS, MACHINES, lineById, machineById, type DowntimeEvent } from "@/lib/mock-data";
import { DowntimeReasonModal } from "@/components/DowntimeReasonModal";
import { AlertTriangle, Pencil } from "lucide-react";

export const Route = createFileRoute("/downtime")({
  head: () => ({ meta: [{ title: "Downtime Logger — FMCG MES" }] }),
  component: DowntimePage,
});

function fmt(t: string) { return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

function DowntimePage() {
  const [active, setActive] = useState<DowntimeEvent | null>(null);
  const events = useMemo(() => [...DOWNTIME_EVENTS].sort((a, b) => +new Date(b.startTime) - +new Date(a.startTime)), []);
  const open = events.filter((e) => !e.endTime);
  const unassigned = events.filter((e) => !e.reason);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Data Logger</div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">Downtime Logger</h1>
          <p className="text-sm text-muted-foreground mt-1">Machine ST, ET and reason — fill missing reasons to close the loop</p>
        </div>
        {unassigned.length > 0 && (
          <Badge variant="outline" className="bg-status-warning/10 text-status-warning border-status-warning/30 uppercase tracking-wider">
            <AlertTriangle className="size-3 mr-1" /> {unassigned.length} reasons pending
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Stat label="Open Events" value={open.length} accent="text-status-down" />
        <Stat label="Total Min Today" value={events.reduce((s, e) => s + e.duration, 0)} accent="text-status-warning" />
        <Stat label="Pending Reasons" value={unassigned.length} accent="text-primary" />
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Events</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium">Machine</th>
                  <th className="text-left py-2 font-medium">Line</th>
                  <th className="text-left py-2 font-medium">ST</th>
                  <th className="text-left py-2 font-medium">ET</th>
                  <th className="text-right py-2 font-medium">Duration</th>
                  <th className="text-left py-2 font-medium">Reason</th>
                  <th className="text-left py-2 font-medium">Logged by</th>
                  <th className="text-right py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const m = machineById(e.machineId);
                  const isOpen = !e.endTime;
                  const needsReason = !e.reason;
                  return (
                    <tr key={e.id} className="border-b border-border/60 last:border-0">
                      <td className="py-2.5 font-medium">{m?.name}</td>
                      <td className="py-2.5 text-muted-foreground text-xs">{lineById(m?.lineId ?? "")?.name}</td>
                      <td className="py-2.5 mono text-xs">{fmt(e.startTime)}</td>
                      <td className="py-2.5 mono text-xs">{e.endTime ? fmt(e.endTime) : <span className="text-status-down">— ongoing</span>}</td>
                      <td className="py-2.5 text-right num">{e.duration} min</td>
                      <td className="py-2.5">
                        {needsReason
                          ? <Badge variant="outline" className="bg-status-warning/10 text-status-warning border-status-warning/30 uppercase text-[10px] tracking-wider">Reason missing</Badge>
                          : <span className="text-sm">{e.reason}</span>}
                      </td>
                      <td className="py-2.5 text-muted-foreground text-xs">{e.loggedBy ?? "—"}</td>
                      <td className="py-2.5 text-right">
                        <Button size="sm" variant={needsReason ? "default" : "ghost"} onClick={() => setActive(e)}>
                          <Pencil className="size-3 mr-1" /> {needsReason ? "Log reason" : "Edit"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <DowntimeReasonModal event={active} open={!!active} onClose={() => setActive(null)} />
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
