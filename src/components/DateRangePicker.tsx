import { useMemo } from "react";
import { DatePicker } from "@faclon-labs/design-sdk/DatePicker";

export type DateRangePreset = "7d" | "30d" | "3m" | "6m" | "1y" | "custom";

export interface DateRange {
  start: string;
  end: string;
  preset: DateRangePreset;
}

const PRESETS: {
  key: Exclude<DateRangePreset, "custom">;
  label: string;
  days: number;
}[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "3m", label: "Last 3 months", days: 90 },
  { key: "6m", label: "Last 6 months", days: 180 },
  { key: "1y", label: "Last 1 year", days: 365 },
];

const toISODate = (d: Date) => d.toISOString().slice(0, 10);
const fromISO = (s: string) => new Date(s + "T00:00:00");

export function rangeFromPreset(preset: DateRangePreset): DateRange {
  const end = new Date();
  const p = PRESETS.find((x) => x.key === preset);
  const start = new Date(end);
  start.setDate(end.getDate() - (p?.days ?? 30));
  return { start: toISODate(start), end: toISODate(end), preset };
}

export const DEFAULT_RANGE: DateRange = rangeFromPreset("30d");

function fmtPretty(iso: string) {
  const d = fromISO(iso);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

export function rangeLabel(r: DateRange): string {
  if (r.preset !== "custom") {
    return PRESETS.find((p) => p.key === r.preset)?.label ?? "Last 30 days";
  }
  return `${fmtPretty(r.start)} → ${fmtPretty(r.end)}`;
}

export function DateRangePicker({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  className?: string;
}) {
  const rangeValue = useMemo(
    () => ({ start: fromISO(value.start), end: fromISO(value.end) }),
    [value.start, value.end],
  );

  const presets = useMemo(
    () => PRESETS.map((p) => ({ label: p.label, value: p.key })),
    [],
  );

  return (
    <DatePicker
      mode="range"
      label="Date range"
      placeholder="Pick a date range"
      rangeValue={rangeValue}
      onRangeChange={(v) => {
        if (!v) return;
        onChange({
          start: toISODate(v.start),
          end: toISODate(v.end),
          preset: "custom",
        });
      }}
      showPresets
      presets={presets}
      selectedPreset={value.preset === "custom" ? undefined : value.preset}
      onPresetSelect={(key) =>
        onChange(rangeFromPreset(key as DateRangePreset))
      }
    />
  );
}
