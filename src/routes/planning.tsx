import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { LINES, PLAN, lineById } from "@/lib/mock-data";

export const Route = createFileRoute("/planning")({
  head: () => ({ meta: [{ title: "Planning — FMCG MES" }] }),
  component: PlanningPage,
});

function fmt(t: string) { return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

function PlanningPage() {
  return (
    <div className="p-6 space-y-6">
      <Header />
      <div className="grid gap-4">
        {LINES.map((line) => {
          const items = PLAN.filter((p) => p.lineId === line.id);
          return (
            <Card key={line.id} className="bg-surface">
              <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-sm">{line.name}</CardTitle>
                  <div className="text-xs text-muted-foreground">{line.product} · {items.length} batches today</div>
                </div>
                <div className="text-xs text-muted-foreground">SAP synced · {new Date().toLocaleTimeString()}</div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="text-left py-2 font-medium">Batch</th>
                        <th className="text-left py-2 font-medium">SKU</th>
                        <th className="text-right py-2 font-medium">Target</th>
                        <th className="text-right py-2 font-medium">Actual</th>
                        <th className="py-2 font-medium w-48">Progress</th>
                        <th className="text-left py-2 font-medium">ST → ET</th>
                        <th className="text-left py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((p) => {
                        const pct = Math.min(100, Math.round((p.actualQty / p.targetQty) * 100));
                        const tone = p.status === "active" ? "bg-status-running/15 text-status-running border-status-running/30"
                          : p.status === "delayed" ? "bg-status-down/15 text-status-down border-status-down/30"
                          : p.status === "completed" ? "bg-primary/15 text-primary border-primary/30"
                          : "bg-status-idle/15 text-status-idle border-status-idle/30";
                        return (
                          <tr key={p.id} className="border-b border-border/60 last:border-0">
                            <td className="py-2.5 mono text-xs">{p.batchNo}</td>
                            <td className="py-2.5"><div className="font-medium">{p.skuName}</div><div className="text-[11px] text-muted-foreground mono">{p.sku}</div></td>
                            <td className="py-2.5 text-right num">{p.targetQty.toLocaleString()}</td>
                            <td className="py-2.5 text-right num">{p.actualQty.toLocaleString()}</td>
                            <td className="py-2.5"><div className="flex items-center gap-2"><Progress value={pct} className="h-1.5" /><span className="num text-xs w-10 text-right">{pct}%</span></div></td>
                            <td className="py-2.5 mono text-xs">{fmt(p.startTime)} → {fmt(p.endTime)}</td>
                            <td className="py-2.5"><Badge variant="outline" className={`${tone} uppercase text-[10px] tracking-wider`}>{p.status}</Badge></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Header() {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Data Logger</div>
      <h1 className="text-2xl font-semibold tracking-tight mt-1">Production Planning</h1>
      <p className="text-sm text-muted-foreground mt-1">Active and scheduled batches per line · SKU details synced from SAP</p>
    </div>
  );
}
