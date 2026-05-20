import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { plantById } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

/** Standard recommendation row used by every dashboard.
 *  Schema mirrors the FMCG safety incident format:
 *    ID · Plant · Timeline / Occurred On · Type · Description · Impact · Recommendation */
export interface RecommendationRow {
  id: string;
  plantId: string;
  occurredAt: string;
  type: string;
  description: string;
  impact: string;
  recommendation: string;
  priority?: "urgent" | "high" | "med" | "low";
}

const PRIORITY_CLASS: Record<NonNullable<RecommendationRow["priority"]>, string> = {
  urgent: "bg-status-down/15 text-status-down border-status-down/40",
  high:   "bg-status-down/10 text-status-down border-status-down/30",
  med:    "bg-status-warning/15 text-status-warning border-status-warning/40",
  low:    "bg-status-running/15 text-status-running border-status-running/40",
};

const PRIORITY_ORDER: NonNullable<RecommendationRow["priority"]>[] = ["urgent", "high", "med", "low"];

export function RecommendationsTable({
  title,
  rows,
  plantId,
  idHeader = "Incident ID",
  typeHeader = "Incident Type",
  descriptionHeader = "Incident Description",
}: {
  title: string;
  rows: RecommendationRow[];
  /** When provided, filters rows to this plant. Otherwise shows every plant's rows. */
  plantId?: string;
  idHeader?: string;
  typeHeader?: string;
  descriptionHeader?: string;
}) {
  // First narrow to the plant scope. Then category + priority filters operate on that scope.
  const scoped = useMemo(
    () => (plantId ? rows.filter((r) => r.plantId === plantId) : rows),
    [rows, plantId],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    scoped.forEach((r) => set.add(r.type));
    return Array.from(set).sort();
  }, [scoped]);

  const prioritiesPresent = useMemo(() => {
    const set = new Set<NonNullable<RecommendationRow["priority"]>>();
    scoped.forEach((r) => { if (r.priority) set.add(r.priority); });
    return PRIORITY_ORDER.filter((p) => set.has(p));
  }, [scoped]);

  const [category, setCategory] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");

  const filtered = useMemo(
    () => scoped.filter((r) =>
      (category === "all" || r.type === category) &&
      (priority === "all" || r.priority === priority),
    ),
    [scoped, category, priority],
  );

  const showPlantColumn = !plantId;

  return (
    <Card className="bg-surface">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm">{title}</CardTitle>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {filtered.length} of {scoped.length} items
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Filters */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground w-20">Category</span>
            <FilterChip active={category === "all"} onClick={() => setCategory("all")} label="All" />
            {categories.map((c) => (
              <FilterChip key={c} active={category === c} onClick={() => setCategory(c)} label={c} />
            ))}
          </div>
          {prioritiesPresent.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground w-20">Priority</span>
              <FilterChip active={priority === "all"} onClick={() => setPriority("all")} label="All" />
              {prioritiesPresent.map((p) => (
                <FilterChip key={p} active={priority === p} onClick={() => setPriority(p)} label={p} className={PRIORITY_CLASS[p]} />
              ))}
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border">
                <th className="text-left font-medium py-2 pr-3 whitespace-nowrap">{idHeader}</th>
                {showPlantColumn && <th className="text-left font-medium py-2 pr-3 whitespace-nowrap">Plant</th>}
                <th className="text-left font-medium py-2 pr-3 whitespace-nowrap">Timeline / Occurred On</th>
                <th className="text-left font-medium py-2 pr-3 whitespace-nowrap">{typeHeader}</th>
                <th className="text-left font-medium py-2 pr-3">{descriptionHeader}</th>
                <th className="text-left font-medium py-2 pr-3">Impact</th>
                <th className="text-left font-medium py-2 pr-3">Dashboard Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0 align-top hover:bg-sidebar-accent/30 transition">
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="num font-mono text-xs text-foreground">{r.id}</span>
                      {r.priority && (
                        <Badge variant="outline" className={cn("text-[9px] uppercase tracking-wider", PRIORITY_CLASS[r.priority])}>
                          {r.priority}
                        </Badge>
                      )}
                    </div>
                  </td>
                  {showPlantColumn && (
                    <td className="py-3 pr-3 whitespace-nowrap text-xs">
                      {plantById(r.plantId)?.name.replace(" Plant", "") ?? r.plantId}
                    </td>
                  )}
                  <td className="py-3 pr-3 whitespace-nowrap text-muted-foreground text-xs">{r.occurredAt}</td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <Badge variant="outline" className="text-[10px] uppercase tracking-wider">{r.type}</Badge>
                  </td>
                  <td className="py-3 pr-3 text-sm leading-snug min-w-[220px]">{r.description}</td>
                  <td className="py-3 pr-3 text-sm text-muted-foreground leading-snug min-w-[160px]">{r.impact}</td>
                  <td className="py-3 pr-3 text-sm leading-snug min-w-[260px]">{r.recommendation}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={showPlantColumn ? 7 : 6} className="py-10 text-center text-sm text-muted-foreground">
                    No recommendations match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function FilterChip({
  active, onClick, label, className,
}: { active: boolean; onClick: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-7 px-2.5 rounded-full border text-[11px] uppercase tracking-wider transition-colors",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground",
        !active && className,
      )}
    >
      {label}
    </button>
  );
}
