import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine,
} from "recharts";
import { cn } from "@/lib/utils";
import { PLANT_COLOR, type PlantTrendPoint } from "@/lib/mock-data";

export interface PlantTrendChartProps {
  data: PlantTrendPoint[];
  plants: { id: string; name: string; code?: string }[];
  yDomain?: [number | "auto", number | "auto"];
  yFormat?: (v: number) => string;
  valueFormat?: (v: number) => string;
  groupLabel?: string;            // default "All plants"
  groupColor?: string;            // default white-ish
  height?: number;                // default 280
  ucl?: number;                   // Upper Control Limit
  lcl?: number;                   // Lower Control Limit
  uclLabel?: string;              // default "UCL"
  lclLabel?: string;              // default "LCL"
}

export function PlantTrendChart({
  data,
  plants,
  yDomain = ["auto", "auto"],
  yFormat = (v) => `${v}`,
  valueFormat,
  groupLabel = "All plants",
  groupColor = "var(--foreground)",
  height = 280,
  ucl,
  lcl,
  uclLabel = "UCL",
  lclLabel = "LCL",
}: PlantTrendChartProps) {
  // Exactly one line is focused at any time. Default = "group" (All plants).
  // Clicking a plant chip moves focus there; the group line dims like others.
  const [focused, setFocused] = useState<string>("group");
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const fmt = valueFormat ?? yFormat;
  const toggleHidden = (id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const setFocus = (id: string) => setFocused(id);
  const isHidden = (id: string) => hidden.has(id);
  const isDimmed = (id: string) => focused !== id;
  const opacityFor = (id: string) => (isDimmed(id) ? 0.18 : 1);
  const strokeFor = (id: string) => (focused === id ? (id === "group" ? 3 : 3) : id === "group" ? 1.5 : 1.25);

  const allIds: { id: string; label: string; color: string; isGroup: boolean }[] = [
    { id: "group", label: groupLabel, color: groupColor, isGroup: true },
    ...plants.map((p) => ({
      id: p.id,
      label: p.code ?? p.name,
      color: PLANT_COLOR[p.id] ?? "var(--primary)",
      isGroup: false,
    })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={20}
            />
            <YAxis
              domain={yDomain}
              tickFormatter={yFormat}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              width={42}
            />
            <Tooltip
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
                padding: "6px 10px",
              }}
              labelStyle={{ color: "var(--foreground)", fontWeight: 600, marginBottom: 4 }}
              formatter={(v: number, name: string) => [fmt(v), name]}
            />
            <Legend content={() => null} />
            {typeof ucl === "number" && (
              <ReferenceLine
                y={ucl}
                stroke="var(--status-down)"
                strokeDasharray="4 3"
                strokeWidth={1}
                ifOverflow="extendDomain"
                label={{
                  value: `${uclLabel} ${fmt(ucl)}`,
                  position: "right",
                  fontSize: 10,
                  fill: "var(--status-down)",
                }}
              />
            )}
            {typeof lcl === "number" && (
              <ReferenceLine
                y={lcl}
                stroke="var(--status-down)"
                strokeDasharray="4 3"
                strokeWidth={1}
                ifOverflow="extendDomain"
                label={{
                  value: `${lclLabel} ${fmt(lcl)}`,
                  position: "right",
                  fontSize: 10,
                  fill: "var(--status-down)",
                }}
              />
            )}
            {/* Group line first so plant lines paint over it on hover. */}
            {!isHidden("group") && (
              <Line
                type="monotone"
                dataKey="group"
                name={groupLabel}
                stroke={groupColor}
                strokeWidth={strokeFor("group")}
                strokeOpacity={opacityFor("group")}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: groupColor }}
                isAnimationActive={false}
              />
            )}
            {plants.map((p) => {
              if (isHidden(p.id)) return null;
              const color = PLANT_COLOR[p.id] ?? "var(--primary)";
              return (
                <Line
                  key={p.id}
                  type="monotone"
                  dataKey={p.id}
                  name={p.code ?? p.name}
                  stroke={color}
                  strokeWidth={strokeFor(p.id)}
                  strokeOpacity={opacityFor(p.id)}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0, fill: color }}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Legend chips · click body to focus · click eye to hide */}
      <div className="flex flex-wrap items-center gap-1.5">
        {allIds.map((item) => {
          const hidden = isHidden(item.id);
          const isFocused = focused === item.id;
          return (
            <div
              key={item.id}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border text-[11px] transition",
                hidden
                  ? "border-border bg-card/40 text-muted-foreground/60"
                  : isFocused
                    ? "border-foreground/50 bg-accent/40"
                    : "border-border bg-card hover:bg-accent/30",
              )}
            >
              <button
                onClick={() => toggleHidden(item.id)}
                className="px-1.5 py-1 hover:opacity-80 transition"
                title={hidden ? `Show ${item.label}` : `Hide ${item.label}`}
                aria-label={hidden ? `Show ${item.label}` : `Hide ${item.label}`}
              >
                {hidden
                  ? <EyeOff className="size-3 text-muted-foreground" />
                  : <Eye className="size-3" style={{ color: item.color }} />}
              </button>
              <button
                onClick={() => !hidden && setFocus(item.id)}
                disabled={hidden}
                className="pr-2 py-1 flex items-center gap-1.5 disabled:cursor-not-allowed"
                title={hidden ? "" : isFocused ? `${item.label} focused` : `Focus ${item.label}`}
              >
                <span
                  className={cn("inline-block rounded-sm", item.isGroup ? "h-0.5 w-3" : "h-0.5 w-3")}
                  style={{ background: item.color, opacity: hidden ? 0.4 : 1 }}
                />
                <span className={cn("font-medium", item.isGroup && "italic")}>{item.label}</span>
              </button>
            </div>
          );
        })}
        {(focused !== "group" || hidden.size > 0) && (
          <button
            onClick={() => { setFocused("group"); setHidden(new Set()); }}
            className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 ml-1"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
