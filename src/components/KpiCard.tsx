import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label, value, unit, hint, accent, icon,
}: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; accent?: "primary" | "warning" | "down" | "running"; icon?: ReactNode }) {
  const accentCls = {
    primary: "text-primary",
    warning: "text-status-warning",
    down: "text-status-down",
    running: "text-status-running",
  }[accent ?? "primary"];
  return (
    <Card className="bg-surface border-border">
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
        <CardTitle className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-medium">{label}</CardTitle>
        {icon && <span className={cn("opacity-70", accentCls)}>{icon}</span>}
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-1">
          <span className={cn("num text-3xl font-semibold tracking-tight", accentCls)}>{value}</span>
          {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
        </div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}
