import Highcharts from "highcharts";

let applied = false;

export function applyChartTheme() {
  if (applied) return;
  applied = true;

  const css = (name: string, fallback: string) => {
    if (typeof window === "undefined") return fallback;
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  };

  const fg = css("--foreground", "#0f172a");
  const muted = css("--muted-foreground", "#64748b");
  const border = css("--border", "#e2e8f0");
  const popover = css("--popover", "#ffffff");

  Highcharts.setOptions({
    colors: ["#0d9488", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ef4444", "#10b981", "#6366f1"],
    chart: {
      backgroundColor: "transparent",
      style: { fontFamily: "Inter, system-ui, sans-serif" },
      spacing: [12, 12, 12, 12],
    },
    title: { style: { fontSize: "13px", fontWeight: "600", color: fg } },
    xAxis: {
      gridLineWidth: 0,
      lineColor: border,
      tickColor: border,
      labels: { style: { color: muted, fontSize: "11px" } },
    },
    yAxis: {
      gridLineColor: border,
      gridLineDashStyle: "Dash",
      labels: { style: { color: muted, fontSize: "11px" } },
      title: { style: { color: muted, fontSize: "11px" } },
    },
    legend: {
      itemStyle: { color: fg, fontWeight: "400", fontSize: "11px" },
      itemHoverStyle: { color: "#14b8a6" },
    },
    tooltip: {
      backgroundColor: popover,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: border,
      shadow: true,
      style: { color: fg, fontSize: "11px" },
    },
    plotOptions: {
      series: { animation: { duration: 600 } },
      column: { borderRadius: 4, borderWidth: 0 },
      pie: { borderColor: popover, borderWidth: 1 },
    },
    credits: { enabled: false },
  } as Highcharts.Options);
}

export function fmtHHMM(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}
