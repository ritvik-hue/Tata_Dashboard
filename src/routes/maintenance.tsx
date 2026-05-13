import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MACHINES, lineById, trendData } from "@/lib/mock-data";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { Wrench, Zap, Gauge, Bolt } from "lucide-react";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";

export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Maintenance & EMS — FMCG MES" }] }),
  component: MaintenancePage,
});

// Synthetic SEC (Specific Energy Consumption) per machine
const energyByMachine = MACHINES.map((m) => ({
  ...m,
  kwh: +(2 + Math.random() * 8).toFixed(1),
  sec: +(0.05 + Math.random() * 0.25).toFixed(3),  // kWh/unit
}));

const energyTrend = trendData(14).map((d, i) => ({
  label: d.label,
  Soap: 220 + i * 4 + (i % 3) * 10,
  Beverages: 410 + (i % 4) * 12,
  Cookies: 360 + (i % 5) * 9,
  Masala: 180 + (i % 2) * 8,
  Juices: 470 + (i % 3) * 14,
}));

function MaintenancePage() {
  const loading = useInitialLoad(500);
  const totalKwh = energyByMachine.reduce((s, m) => s + m.kwh, 0);
  const avgSec = (energyByMachine.reduce((s, m) => s + m.sec, 0) / energyByMachine.length).toFixed(3);

  if (loading) return <PageSkeleton kpis={4} rows={5} />;

  return (
    <div className="p-6 space-y-4">
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Analysis · Maintenance</div>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">Maintenance & EMS</h1>
        <p className="text-sm text-muted-foreground mt-1">Energy Management System — specific energy consumption per machine and production module</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Total kWh / hr" value={totalKwh.toFixed(1)} icon={<Zap className="size-4" />} accent="text-accent" />
        <Stat label="Avg SEC" value={avgSec} unit="kWh/unit" icon={<Gauge className="size-4" />} accent="text-primary" />
        <Stat label="Critical Machines" value={MACHINES.filter((m) => m.critical).length.toString()} icon={<Bolt className="size-4" />} accent="text-status-warning" />
        <Stat label="Open Maint. Orders" value="3" icon={<Wrench className="size-4" />} accent="text-status-down" />
      </div>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Energy Consumption · 14-day trend per product line</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={energyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="Soap" stackId="1" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.4} />
                <Area type="monotone" dataKey="Beverages" stackId="1" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.4} />
                <Area type="monotone" dataKey="Cookies" stackId="1" stroke="var(--chart-3)" fill="var(--chart-3)" fillOpacity={0.4} />
                <Area type="monotone" dataKey="Masala" stackId="1" stroke="var(--chart-4)" fill="var(--chart-4)" fillOpacity={0.4} />
                <Area type="monotone" dataKey="Juices" stackId="1" stroke="var(--chart-5)" fill="var(--chart-5)" fillOpacity={0.4} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-surface">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Specific Energy Consumption · per machine</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium">Machine</th>
                  <th className="text-left py-2 font-medium">Line</th>
                  <th className="text-right py-2 font-medium">Power (kW)</th>
                  <th className="text-right py-2 font-medium">SEC (kWh/unit)</th>
                  <th className="text-left py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {energyByMachine.map((m) => (
                  <tr key={m.id} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5 font-medium">{m.name}</td>
                    <td className="py-2.5 text-muted-foreground text-xs">{lineById(m.lineId)?.name}</td>
                    <td className="py-2.5 text-right num">{m.kwh}</td>
                    <td className="py-2.5 text-right num">{m.sec}</td>
                    <td className="py-2.5">
                      {m.sec > 0.2
                        ? <span className="inline-flex items-center gap-1 text-status-down text-xs uppercase tracking-wider">High</span>
                        : m.sec > 0.13
                          ? <span className="inline-flex items-center gap-1 text-status-warning text-xs uppercase tracking-wider">Watch</span>
                          : <span className="inline-flex items-center gap-1 text-status-running text-xs uppercase tracking-wider">Optimal</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, unit, icon, accent }: { label: string; value: string; unit?: string; icon: React.ReactNode; accent: string }) {
  return (
    <Card className="bg-surface">
      <CardContent className="pt-5">
        <div className="flex items-center justify-between">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
          <span className={accent}>{icon}</span>
        </div>
        <div className="flex items-baseline gap-1 mt-1">
          <div className={`num text-3xl font-semibold ${accent}`}>{value}</div>
          {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
