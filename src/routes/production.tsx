import { useMemo, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { z } from "zod";
import {
  Activity,
  AlertTriangle,
  Factory,
  TrendingUp,
  ArrowRight,
  Gauge,
} from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Tabs, TabItem } from "@faclon-labs/design-sdk/Tabs";
import { Badge } from "@faclon-labs/design-sdk/Badge";
import { PieChart } from "@faclon-labs/design-sdk/PieChart";
import {
  Table,
  TableHeader,
  TableHeaderRow,
  TableHeaderCell,
  TableBody,
  TableRow,
  TableCell,
} from "@faclon-labs/design-sdk/Table";
import {
  Drawer,
  DrawerHeader,
  DrawerBody,
} from "@faclon-labs/design-sdk/Drawer";

import { PLANTS, plantById, plantTrend } from "@/lib/mock-data";
import { PROD_LINES } from "@/data/production";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PlantRanking } from "@/components/PlantRanking";
import { PlantSelector } from "@/components/PlantSelector";
import { LineCarousel } from "@/components/LineCarousel";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { RecommendationsTable } from "@/components/RecommendationsTable";
import {
  PRODUCTIVITY_RECS,
  PRODUCTIVITY_COLUMNS,
} from "@/data/recommendations";
import {
  DateRangePicker,
  DEFAULT_RANGE,
  type DateRange,
} from "@/components/DateRangePicker";

const productionSearch = z.object({ plant: z.string().optional() });

export const Route = createFileRoute("/production")({
  head: () => ({ meta: [{ title: "Production Console — FMCG MES" }] }),
  validateSearch: productionSearch,
  component: ProductionPage,
});

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function ProductionPage() {
  const loading = useInitialLoad(400);
  const [tab, setTab] = useState<string>("live");
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/production" });
  const plantId =
    search.plant && PLANTS.some((p) => p.id === search.plant)
      ? search.plant
      : undefined;
  const setPlant = (id: string | undefined) =>
    navigate({ search: (id ? { plant: id } : {}) as never });
  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);

  if (loading) return <PageSkeleton />;

  return (
    <div
      className="global-d-flex global-flex-col"
      style={{ gap: "var(--spacing-04)", padding: "var(--spacing-07)" }}
    >
      <Tabs value={tab} onChange={setTab}>
        <TabItem value="live" label="Live Dashboard" />
        <TabItem value="analysis" label="Analysis" />
        <TabItem value="recommend" label="Recommendations" />
      </Tabs>

      <div
        className="global-d-flex"
        style={{
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--spacing-03)",
          flexWrap: "wrap",
        }}
      >
        <div
          className="global-d-flex"
          style={{
            alignItems: "center",
            gap: "var(--spacing-03)",
            flexWrap: "wrap",
          }}
        >
          <PlantSelector value={plantId} onChange={setPlant} label="" />
        </div>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      {tab === "live" && <LiveTab plantId={plantId} onPickPlant={setPlant} />}
      {tab === "analysis" && <AnalysisTab plantId={plantId} />}
      {tab === "recommend" && <RecommendTab plantId={plantId} />}
    </div>
  );
}

function LiveTab({
  plantId,
  onPickPlant,
}: {
  plantId?: string;
  onPickPlant: (id: string | undefined) => void;
}) {
  if (!plantId) return <AllPlantsLive onPickPlant={onPickPlant} />;
  return <SinglePlantLive plantId={plantId} />;
}

function AllPlantsLive({
  onPickPlant,
}: {
  onPickPlant: (id: string) => void;
}) {
  const rows = useMemo(() => {
    return PLANTS.map((p) => {
      const lns = PROD_LINES.filter((l) => l.plant === p.name);
      if (!lns.length) return null;
      const n = lns.length;
      const oee = lns.reduce((s, l) => s + l.oee, 0) / n;
      const a = lns.reduce((s, l) => s + l.availability, 0) / n;
      const perf = lns.reduce((s, l) => s + l.performance, 0) / n;
      const qq = lns.reduce((s, l) => s + l.quality, 0) / n;
      const running = lns.filter(
        (l) => l.status === "running" || l.status === "slow",
      ).length;
      const output = lns.reduce((s, l) => s + l.outputNow, 0);
      const target = lns.reduce((s, l) => s + l.outputTarget, 0);
      const alerts = lns.reduce((s, l) => s + l.alerts.length, 0);
      const product = lns[0].product;
      return {
        plant: p,
        n,
        oee,
        a,
        p: perf,
        q: qq,
        running,
        output,
        target,
        alerts,
        product,
      };
    }).filter(Boolean) as Array<{
      plant: (typeof PLANTS)[number];
      n: number;
      oee: number;
      a: number;
      p: number;
      q: number;
      running: number;
      output: number;
      target: number;
      alerts: number;
      product: string;
    }>;
  }, []);

  const totalOutput = rows.reduce((s, r) => s + r.output, 0);
  const totalTarget = rows.reduce((s, r) => s + r.target, 0);
  const groupOEE =
    totalTarget > 0
      ? rows.reduce((s, r) => s + r.oee * r.target, 0) / totalTarget
      : 0;
  const totalLines = rows.reduce((s, r) => s + r.n, 0);
  const activeLines = rows.reduce((s, r) => s + r.running, 0);
  const totalAlerts = rows.reduce((s, r) => s + r.alerts, 0);
  const attain = totalTarget ? totalOutput / totalTarget : 0;

  const trendData = useMemo(() => {
    const baseline: Record<string, number> = {};
    rows.forEach((r) => {
      baseline[r.plant.id] = r.oee * 100;
    });
    return plantTrend(baseline, {
      days: 30,
      variance: 0.07,
      seed: 11,
      decimals: 1,
    });
  }, [rows]);

  return (
    <div
      className="global-d-flex global-flex-col"
      style={{ gap: "var(--spacing-04)" }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "var(--spacing-03)",
        }}
      >
        <KpiCard
          label="Group OEE"
          value={pct(groupOEE)}
          accent="primary"
          icon={<Gauge size={16} />}
          hint={`avg of ${rows.length} plants`}
        />
        <KpiCard
          label="Output Today"
          value={totalOutput.toLocaleString()}
          unit={`/ ${totalTarget.toLocaleString()} units`}
          accent={attain >= 0.85 ? "running" : "warning"}
          icon={<TrendingUp size={16} />}
          hint={`${pct(attain)} of plan`}
        />
        <KpiCard
          label="Active Lines"
          value={activeLines.toString()}
          unit={`/ ${totalLines} lines`}
          accent="running"
          icon={<Activity size={16} />}
        />
        <KpiCard
          label="Open Alerts"
          value={totalAlerts.toString()}
          accent={totalAlerts === 0 ? "running" : "warning"}
          icon={<AlertTriangle size={16} />}
          hint="across all plants · 30 min"
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "var(--spacing-04)",
        }}
      >
        <PlantTrendChart
          title="OEE · last 30 days · by plant"
          data={trendData}
          plants={rows.map((r) => ({
            id: r.plant.id,
            name: r.plant.name,
            code: r.plant.name.replace(" Plant", ""),
          }))}
          yFormat={(v) => `${Math.round(v)}%`}
          ucl={85}
          lcl={65}
        />

        <PlantRanking
          title="Plant Ranking · OEE"
          hint="best → worst"
          onPick={onPickPlant}
          rows={rows.map((r) => ({
            plantId: r.plant.id,
            name: r.plant.name,
            location: r.plant.location,
            value: r.oee,
            formatted: pct(r.oee),
            meta: r.product,
            trend: trendData.map((p) => p[r.plant.id] as number),
          }))}
        />
      </div>

      <Table
        data={{ nodes: rows.map((r) => ({ id: r.plant.id, ...r })) }}
        toolbar={
          <div style={{ padding: "var(--spacing-03) var(--spacing-04)" }}>
            <span className="BodyMediumSemibold">Plants · drill down</span>
          </div>
        }
      >
        {(items) => (
          <>
            <TableHeader>
              <TableHeaderRow>
                <TableHeaderCell>Plant</TableHeaderCell>
                <TableHeaderCell>Product</TableHeaderCell>
                <TableHeaderCell>OEE</TableHeaderCell>
                <TableHeaderCell>A</TableHeaderCell>
                <TableHeaderCell>P</TableHeaderCell>
                <TableHeaderCell>Q</TableHeaderCell>
                <TableHeaderCell>Lines</TableHeaderCell>
                <TableHeaderCell>Output</TableHeaderCell>
                <TableHeaderCell>Alerts</TableHeaderCell>
              </TableHeaderRow>
            </TableHeader>
            <TableBody>
              {items.map((r) => (
                <TableRow
                  key={r.id}
                  item={r}
                  onClick={() => onPickPlant(r.plant.id)}
                >
                  <TableCell>
                    <div
                      className="global-d-flex"
                      style={{
                        alignItems: "center",
                        gap: "var(--spacing-02)",
                      }}
                    >
                      <Factory
                        size={16}
                        style={{ color: "var(--text-brand-default)" }}
                      />
                      <div>
                        <div className="BodySmallSemibold">
                          {r.plant.name}
                        </div>
                        <div
                          className="BodyXSmallRegular"
                          style={{ color: "var(--text-gray-tertiary)" }}
                        >
                          {r.plant.location}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{r.product}</TableCell>
                  <TableCell>{pct(r.oee)}</TableCell>
                  <TableCell>{pct(r.a)}</TableCell>
                  <TableCell>{pct(r.p)}</TableCell>
                  <TableCell>{pct(r.q)}</TableCell>
                  <TableCell>
                    {r.running}/{r.n}
                  </TableCell>
                  <TableCell>{r.output.toLocaleString()}</TableCell>
                  <TableCell>
                    {r.alerts > 0 ? (
                      <span style={{ color: "var(--text-warning-default)" }}>
                        {r.alerts}
                      </span>
                    ) : (
                      <span style={{ color: "var(--text-gray-tertiary)" }}>
                        —
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        )}
      </Table>
    </div>
  );
}

function SinglePlantLive({ plantId }: { plantId: string }) {
  const plantName = plantById(plantId)?.name;
  const lines = useMemo(
    () =>
      plantName
        ? PROD_LINES.filter((l) => l.plant === plantName)
        : PROD_LINES,
    [plantName],
  );
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const line = lines.find((l) => l.id === selectedId) ?? lines[0];
  if (!line) return null;

  const oeeColor =
    line.oee >= 0.75
      ? "var(--text-positive-default)"
      : line.oee >= 0.6
        ? "var(--text-warning-default)"
        : "var(--text-error-default)";

  return (
    <div className="global-d-flex global-flex-col" style={{ gap: "var(--spacing-04)" }}>
      <LineCarousel
        plantId={plantId}
        value={selectedId}
        onChange={setSelectedId}
        showBpr
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "var(--spacing-03)",
        }}
      >
        <KpiTile
          label="OEE"
          value={pct(line.oee)}
          sub="A×P×Q · Target ≥75%"
          color={oeeColor}
        />
        <KpiTile
          label="Availability"
          value={pct(line.availability)}
          sub="Run / Planned"
        />
        <KpiTile
          label="Performance"
          value={pct(line.performance)}
          sub="Actual / Ideal rate"
        />
        <KpiTile
          label="Quality"
          value={pct(line.quality)}
          sub="Good / Total"
        />
        <KpiTile
          label="Output Now"
          value={`${line.outputNow.toLocaleString()}`}
          sub={`/ ${line.outputTarget.toLocaleString()} · ${Math.round((line.outputNow / line.outputTarget) * 100)}%`}
        />
        <KpiTile
          label="Rate"
          value={`${line.rateNow.toLocaleString()} bph`}
          sub={`${Math.round((line.rateNow / line.rateTarget - 1) * 100)}% vs target`}
        />
      </div>

      <Card elevation="None" padding="spacing.5">
        <div
          className="BodyMediumSemibold"
          style={{ marginBottom: "var(--spacing-03)" }}
        >
          Line Flow · {line.name}
        </div>
        <div
          className="global-d-flex"
          style={{ gap: "var(--spacing-02)", overflowX: "auto", paddingBottom: "var(--spacing-02)" }}
        >
          {line.machines.map((m, i) => (
            <div
              key={m.id}
              className="global-d-flex"
              style={{ alignItems: "center", flexShrink: 0 }}
            >
              <Card
                elevation="None"
                padding="spacing.3"
                style={{
                  minWidth: 160,
                  border: "var(--fds-border-subtle)",
                }}
              >
                <div
                  className="global-d-flex"
                  style={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "var(--spacing-02)",
                  }}
                >
                  <span
                    className="BodyXSmallMedium"
                    style={{
                      color: "var(--text-gray-tertiary)",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                    }}
                  >
                    Step {m.step}
                  </span>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background:
                        m.status === "green"
                          ? "var(--background-positive-default)"
                          : m.status === "amber"
                            ? "var(--background-warning-default)"
                            : m.status === "red"
                              ? "var(--background-error-default)"
                              : "var(--text-gray-tertiary)",
                    }}
                  />
                </div>
                <div
                  className="BodyXSmallSemibold"
                  style={{ marginTop: 4, lineHeight: 1.3 }}
                >
                  {m.name}
                </div>
                <div
                  className="global-d-flex"
                  style={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 4,
                  }}
                >
                  <Badge
                    color={m.ccp ? "Information" : "Neutral"}
                    emphasis="Subtle"
                    size="Small"
                    label={m.type}
                  />
                  <span
                    className="BodyXSmallRegular"
                    style={{
                      color: "var(--text-gray-tertiary)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {pct(m.oee)}
                  </span>
                </div>
              </Card>
              {i < line.machines.length - 1 && (
                <ArrowRight
                  size={16}
                  style={{
                    color: "var(--text-brand-default)",
                    margin: "0 var(--spacing-01)",
                    flexShrink: 0,
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card elevation="None" padding="spacing.5">
        <div
          className="BodyMediumSemibold"
          style={{ marginBottom: "var(--spacing-03)" }}
        >
          Active Alerts (30 min)
        </div>
        <div className="global-d-flex global-flex-col" style={{ gap: "var(--spacing-02)" }}>
          {line.alerts.length === 0 && (
            <div
              className="BodySmallRegular"
              style={{ color: "var(--text-gray-tertiary)" }}
            >
              No active alerts.
            </div>
          )}
          {line.alerts.map((al, i) => (
            <div
              key={i}
              className="global-d-flex"
              style={{ alignItems: "flex-start", gap: "var(--spacing-02)" }}
            >
              <Badge
                color={
                  al.severity === "high"
                    ? "Negative"
                    : al.severity === "med"
                      ? "Notice"
                      : "Neutral"
                }
                emphasis="Subtle"
                size="Small"
                label={al.severity}
              />
              <div>
                <div className="BodySmallRegular">{al.text}</div>
                <div
                  className="BodyXSmallRegular"
                  style={{ color: "var(--text-gray-tertiary)" }}
                >
                  {al.time}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  color?: string;
}) {
  return (
    <Card elevation="None" padding="spacing.4">
      <div
        className="BodyXSmallMedium"
        style={{
          color: "var(--text-gray-tertiary)",
          textTransform: "uppercase",
          letterSpacing: "0.12em",
        }}
      >
        {label}
      </div>
      <div
        className="HeadingSmallSemibold"
        style={{
          marginTop: "var(--spacing-02)",
          color: color ?? "var(--text-brand-default)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </div>
      <div
        className="BodyXSmallRegular"
        style={{
          marginTop: 2,
          color: "var(--text-gray-tertiary)",
        }}
      >
        {sub}
      </div>
    </Card>
  );
}

function AnalysisTab({ plantId }: { plantId?: string }) {
  const [drill, setDrill] = useState<string | null>(null);

  const data = useMemo(() => {
    const plantName = plantId ? plantById(plantId)?.name : undefined;
    const lns = plantName
      ? PROD_LINES.filter((l) => l.plant === plantName)
      : PROD_LINES;
    const byCategory: Record<string, number> = {};
    lns.forEach((l) => {
      l.machines.forEach((m) => {
        if (m.status === "red" || m.status === "grey") {
          byCategory["Breakdown"] = (byCategory["Breakdown"] ?? 0) + 1;
        } else if (m.status === "amber") {
          byCategory["Slow Cycle"] = (byCategory["Slow Cycle"] ?? 0) + 1;
        } else if (m.status === "purple") {
          byCategory["Changeover"] = (byCategory["Changeover"] ?? 0) + 1;
        }
      });
      l.alerts.forEach((a) => {
        const k = a.severity === "high" ? "Quality Alert" : "Minor Stop";
        byCategory[k] = (byCategory[k] ?? 0) + 1;
      });
    });
    return Object.entries(byCategory).map(([name, y]) => ({ name, y }));
  }, [plantId]);

  const drillData = useMemo(() => {
    if (!drill) return [];
    const plantName = plantId ? plantById(plantId)?.name : undefined;
    const lns = plantName
      ? PROD_LINES.filter((l) => l.plant === plantName)
      : PROD_LINES;
    return lns.map((l) => ({
      line: l.name,
      plant: l.plant,
      product: l.product,
      events: l.alerts.length,
    }));
  }, [drill, plantId]);

  return (
    <>
      {data.length === 0 ? (
        <Card elevation="None" padding="spacing.5">
          <div
            className="BodySmallRegular"
            style={{ color: "var(--text-gray-tertiary)" }}
          >
            No loss events recorded for the selected scope.
          </div>
        </Card>
      ) : (
        <PieChart
          title={`OEE Loss Analysis · ${plantId ? plantById(plantId)?.name : "All Plants"}`}
          duration="Click slice to drill down"
          data={data}
          donut
          innerSize="55%"
          showLegend
          legendPosition="right"
          showDataLabels
          showDataLabelPercentage
          onChartReady={(chart) => {
            chart.update({
              plotOptions: {
                pie: {
                  point: {
                    events: {
                      click(this: { name: string }) {
                        setDrill(this.name);
                      },
                    },
                  },
                },
              },
            });
          }}
        />
      )}

      <Drawer
        isOpen={!!drill}
        onDismiss={() => setDrill(null)}
        accessibilityLabel="Drill down"
      >
        <DrawerHeader>
          <span className="BodyLargeSemibold">{drill} · per line</span>
        </DrawerHeader>
        <DrawerBody>
          <Table data={{ nodes: drillData.map((r, i) => ({ id: `${i}-${r.line}`, ...r })) }}>
            {(items) => (
              <>
                <TableHeader>
                  <TableHeaderRow>
                    <TableHeaderCell>Line</TableHeaderCell>
                    <TableHeaderCell>Plant</TableHeaderCell>
                    <TableHeaderCell>Product</TableHeaderCell>
                    <TableHeaderCell>Events</TableHeaderCell>
                  </TableHeaderRow>
                </TableHeader>
                <TableBody>
                  {items.map((r) => (
                    <TableRow key={r.id} item={r}>
                      <TableCell>{r.line}</TableCell>
                      <TableCell>{r.plant}</TableCell>
                      <TableCell>{r.product}</TableCell>
                      <TableCell>{r.events}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </>
            )}
          </Table>
        </DrawerBody>
      </Drawer>
    </>
  );
}

function RecommendTab({ plantId }: { plantId?: string }) {
  const scope = plantId ? plantById(plantId)?.name : "All Plants";
  return (
    <RecommendationsTable
      title={`Top Productivity Recommendations · ${scope}`}
      rows={PRODUCTIVITY_RECS}
      columns={PRODUCTIVITY_COLUMNS}
      categoryLabel="OEE Area"
      plantId={plantId}
    />
  );
}

// Link kept available for imports stability — re-export not required.
void Link;
