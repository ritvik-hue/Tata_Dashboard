import Highcharts from "highcharts";

let applied = false;

export function applyChartTheme() {
  // Only meaningful on the client — SSR has no CSS vars so colours would fall
  // back to the light defaults and the `applied` latch would freeze them.
  if (typeof window === "undefined") return;
  if (applied) return;
  applied = true;

  const css = (name: string, fallback: string) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  };

  // Dark-theme fallbacks (the app forces dark mode).
  const fg = css("--foreground", "#e6e8ec");
  const muted = css("--muted-foreground", "#9aa3b2");
  const border = css("--border", "#1f2937");
  const popover = css("--popover", "#0b1220");

  Highcharts.setOptions({
    colors: ["#3CC2C0", "#00AAFF", "#A78BFA", "#F1893F", "#EF4444", "#10B981", "#6366F1"],
    chart: {
      backgroundColor: "transparent",
      style: { fontFamily: "Inter, system-ui, sans-serif", color: fg },
      spacing: [12, 12, 12, 12],
    },
    title: { style: { fontSize: "14px", fontWeight: "600", color: fg } },
    subtitle: { style: { color: muted, fontSize: "12px" } },
    xAxis: {
      gridLineWidth: 0,
      lineColor: border,
      tickColor: border,
      labels: { style: { color: muted, fontSize: "12px" } },
      title: { style: { color: muted, fontSize: "12px" } },
    },
    yAxis: {
      gridLineColor: border,
      gridLineDashStyle: "Dash",
      labels: { style: { color: muted, fontSize: "12px" } },
      title: { style: { color: muted, fontSize: "12px" } },
    },
    legend: {
      itemStyle: { color: fg, fontWeight: "400", fontSize: "12px" },
      itemHoverStyle: { color: "#3CC2C0" },
    },
    tooltip: {
      backgroundColor: popover,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: border,
      shadow: false,
      style: { color: fg, fontSize: "12px" },
      // Highcharts injects inline `color` on the header/category text — force light.
      headerFormat: `<span style="color:${fg};font-weight:600">{point.key}</span><br/>`,
    },
    plotOptions: {
      series: {
        animation: { duration: 600 },
        dataLabels: { style: { color: fg, textOutline: "none", fontWeight: "500" } },
      },
      column: { borderRadius: 4, borderWidth: 0 },
      bar:    { borderRadius: 4, borderWidth: 0 },
      pie:    { borderColor: popover, borderWidth: 1 },
      line:   { marker: { lineColor: popover } },
      spline: { marker: { lineColor: popover } },
    },
    credits: { enabled: false },
  } as Highcharts.Options);
}

export function fmtHHMM(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}
