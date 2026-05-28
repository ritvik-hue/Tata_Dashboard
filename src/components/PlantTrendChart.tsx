import { useMemo } from "react";
import { LineChart } from "@faclon-labs/design-sdk/LineChart";
import { PLANT_COLOR, type PlantTrendPoint } from "@/lib/mock-data";

export interface PlantTrendChartProps {
  data: PlantTrendPoint[];
  plants: { id: string; name: string; code?: string }[];
  yFormat?: (v: number) => string;
  groupLabel?: string;
  groupColor?: string;
  height?: number;
  ucl?: number;
  lcl?: number;
  uclLabel?: string;
  lclLabel?: string;
  title?: string;
}

const TOKEN_COLOR = (token: string) => {
  if (typeof window === "undefined") return token;
  const probe = document.createElement("div");
  probe.style.color = token;
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  document.body.removeChild(probe);
  return resolved || token;
};

export function PlantTrendChart({
  data,
  plants,
  groupLabel = "All plants",
  groupColor,
  ucl,
  lcl,
  uclLabel = "UCL",
  lclLabel = "LCL",
  title,
}: PlantTrendChartProps) {
  const categories = useMemo(() => data.map((d) => d.label), [data]);

  const groupResolved = useMemo(
    () => TOKEN_COLOR(groupColor ?? "var(--text-gray-primary)"),
    [groupColor],
  );

  const series = useMemo(() => {
    const groupSeries = {
      name: groupLabel,
      data: data.map(
        (d) => (d as PlantTrendPoint & Record<string, number>).group ?? 0,
      ),
      color: groupResolved,
    };
    const plantSeries = plants.map((p) => ({
      name: p.code ?? p.name,
      data: data.map(
        (d) => (d as PlantTrendPoint & Record<string, number>)[p.id] ?? 0,
      ),
      color: PLANT_COLOR[p.id] ?? TOKEN_COLOR("var(--text-brand-default)"),
    }));
    return [groupSeries, ...plantSeries];
  }, [data, plants, groupLabel, groupResolved]);

  const plotLines = useMemo(() => {
    const errorColor = TOKEN_COLOR("var(--text-error-default)");
    const out = [];
    if (typeof ucl === "number") {
      out.push({
        value: ucl,
        color: errorColor,
        dashStyle: "Dash" as const,
        width: 1,
        label: `${uclLabel} ${ucl}`,
      });
    }
    if (typeof lcl === "number") {
      out.push({
        value: lcl,
        color: errorColor,
        dashStyle: "Dash" as const,
        width: 1,
        label: `${lclLabel} ${lcl}`,
      });
    }
    return out;
  }, [ucl, lcl, uclLabel, lclLabel]);

  return (
    <LineChart
      title={title}
      series={series}
      categories={categories}
      smooth
      showLegend
      plotLines={plotLines}
    />
  );
}
