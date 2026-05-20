import { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type DateRangePreset = "7d" | "30d" | "3m" | "6m" | "1y" | "custom";

export interface DateRange {
  /** ISO date string (yyyy-mm-dd) */
  start: string;
  /** ISO date string (yyyy-mm-dd) */
  end: string;
  preset: DateRangePreset;
}

const PRESETS: { key: Exclude<DateRangePreset, "custom">; label: string; days: number }[] = [
  { key: "7d",  label: "Last 7 days",   days: 7 },
  { key: "30d", label: "Last 30 days",  days: 30 },
  { key: "3m",  label: "Last 3 months", days: 90 },
  { key: "6m",  label: "Last 6 months", days: 180 },
  { key: "1y",  label: "Last 1 year",   days: 365 },
];

const toISODate = (d: Date) => d.toISOString().slice(0, 10);

/** Build a DateRange for a preset, ending today. */
export function rangeFromPreset(preset: DateRangePreset): DateRange {
  const end = new Date();
  const p = PRESETS.find((x) => x.key === preset);
  const start = new Date(end);
  start.setDate(end.getDate() - (p?.days ?? 30));
  return { start: toISODate(start), end: toISODate(end), preset };
}

/** The app-wide default: matches what the Live KPIs use. */
export const DEFAULT_RANGE: DateRange = rangeFromPreset("30d");

function fmtPretty(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}

export function rangeLabel(r: DateRange): string {
  if (r.preset !== "custom") {
    return PRESETS.find((p) => p.key === r.preset)?.label ?? "Last 30 days";
  }
  return `${fmtPretty(r.start)} → ${fmtPretty(r.end)}`;
}

export function DateRangePicker({
  value, onChange, className,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  // Local form state — only commits on Apply / preset click.
  const [draftStart, setDraftStart] = useState(value.start);
  const [draftEnd,   setDraftEnd]   = useState(value.end);
  useEffect(() => {
    if (open) { setDraftStart(value.start); setDraftEnd(value.end); }
  }, [open, value.start, value.end]);

  const pickPreset = (preset: Exclude<DateRangePreset, "custom">) => {
    onChange(rangeFromPreset(preset));
    setOpen(false);
  };

  const applyCustom = () => {
    if (!draftStart || !draftEnd) return;
    if (draftStart > draftEnd) return;
    onChange({ start: draftStart, end: draftEnd, preset: "custom" });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 px-2.5 text-xs gap-1.5 bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 hover:text-primary",
            className,
          )}
        >
          <Calendar className="size-3.5" />
          {rangeLabel(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="grid grid-cols-[140px_1fr]">
          {/* Presets column */}
          <div className="border-r border-border p-2 space-y-1 bg-muted/20">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground px-2 py-1">Presets</div>
            {PRESETS.map((p) => {
              const active = value.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => pickPreset(p.key)}
                  className={cn(
                    "w-full text-left text-xs px-2 py-1.5 rounded cursor-pointer transition",
                    active ? "bg-primary/15 text-primary font-medium" : "hover:bg-accent",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom column */}
          <div className="p-3 space-y-2.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Custom</div>
            <div className="space-y-1.5">
              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Start</Label>
              <Input
                type="date"
                value={draftStart}
                onChange={(e) => setDraftStart(e.target.value)}
                max={draftEnd}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">End</Label>
              <Input
                type="date"
                value={draftEnd}
                onChange={(e) => setDraftEnd(e.target.value)}
                min={draftStart}
                max={toISODate(new Date())}
                className="h-8 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" className="h-7 text-xs" onClick={applyCustom}>Apply</Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
