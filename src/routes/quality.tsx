import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { ShieldCheck, XOctagon, ArrowRight, Factory } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Tabs, TabItem } from "@faclon-labs/design-sdk/Tabs";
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

import {
  PLANTS,
  LINES,
  MACHINES,
  REJECTION_EVENTS,
  lineById,
  plantById,
  plantTrend,
} from "@/lib/mock-data";
import { PROD_LINES } from "@/data/production";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PlantRanking } from "@/components/PlantRanking";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import { LineCarousel } from "@/components/LineCarousel";
import { KpiCard } from "@/components/KpiCard";
import { RecommendationsTable } from "@/components/RecommendationsTable";
import { QUALITY_RECS, QUALITY_COLUMNS } from "@/data/recommendations";
import {
  DateRangePicker,
  DEFAULT_RANGE,
  type DateRange,
} from "@/components/DateRangePicker";

const qualitySearch = z.object({
  plant: z.string().optional(),
  line: z.string().optional(),
});

export const Route = createFileRoute("/quality")({
  head: () => ({ meta: [{ title: "Quality Console — FMCG MES" }] }),
  validateSearch: qualitySearch,
  component: QualityPage,
});

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function producedForLines(lineIds: Iterable<string>): number {
  const set = lineIds instanceof Set ? lineIds : new Set(lineIds);
  return PROD_LINES.filter((l) => set.has(l.id)).reduce(
    (s, l) => s + l.outputNow,
    0,
  );
}

function qualityBreakdown(lineIds: string[], fpyPct: number) {
  const fpyRatio = Math.max(0, Math.min(1, fpyPct / 100));
  const produced = producedForLines(lineIds);
  const passed = Math.round(produced * fpyRatio);
  const rejected = Math.max(0, produced - passed);
  return { produced, passed, rejected };
}

function QualityPage() {
  const loading = useInitialLoad(500);
  const [tab, setTab] = useState<string>("live");
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/quality" });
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
        <TabItem value="live" label="Live" />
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

      {tab === "live" &&
        (plantId ? (
          <SinglePlantLive plantId={plantId} />
        ) : (
          <AllPlantsLive onPickPlant={setPlant} />
        ))}
      {tab === "analysis" && <AnalysisTab plantId={plantId} />}
      {tab === "recommend" && (
        <RecommendationsTable
          title={`Top Quality Recommendations · ${plantId ? plantById(plantId)?.name : "All Plants"}`}
          rows={QUALITY_RECS}
          columns={QUALITY_COLUMNS}
          categoryLabel="Quality Issue"
          plantId={plantId}
        />
      )}
    </div>
  );
}

function AllPlantsLive({
  onPickPlant,
}: {
  onPickPlant: (id: string) => void;
}) {
  const rows = useMemo(() => {
    return PLANTS.map((p) => {
      const lineIds = new Set(
        LINES.filter((l) => l.plantId === p.id).map((l) => l.id),
      );
      const ms = MACHINES.filter((m) => lineIds.has(m.lineId));
      const ids = new Set(ms.map((m) => m.id));
      const evs = REJECTION_EVENTS.filter((e) => ids.has(e.machineId));
      const scrap = evs
        .filter((e) => e.category === "scrap")
        .reduce((s, e) => s + e.qty, 0);
      const rework = evs
        .filter((e) => e.category === "rework")
        .reduce((s, e) => s + e.qty, 0);
      const totalRej = scrap + rework;
      const running = ms.filter(
        (m) => m.status !== "idle" && m.status !== "down",
      );
      const q = running.length
        ? running.reduce((s, m) => s + m.quality, 0) / running.length
        : 0;
      const fpy = q * 100;
      const reasons: Record<string, number> = {};
      evs.forEach((e) => {
        reasons[e.reason] = (reasons[e.reason] ?? 0) + e.qty;
      });
      const topReason =
        Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      return {
        plant: p,
        fpy,
        rejects: totalRej,
        scrap,
        rework,
        events: evs.length,
        topReason,
        product:
          LINES.find((l) => l.plantId === p.id)?.product ?? "—",
        status:
          fpy < 95
            ? ("red" as const)
            : fpy < 97
              ? ("amber" as const)
              : ("green" as const),
      };
    });
  }, []);

  const groupFPY = rows.reduce((s, r) => s + r.fpy, 0) / rows.length;
  const totalScrap = rows.reduce((s, r) => s + r.scrap, 0);
  const totalRework = rows.reduce((s, r) => s + r.rework, 0);
  const {
    produced: totalProduced,
    passed: totalPassed,
    rejected: totalRejects,
  } = qualityBreakdown(
    LINES.map((l) => l.id),
    groupFPY,
  );

  const fpyTrend = useMemo(() => {
    const baseline: Record<string, number> = {};
    rows.forEach((r) => {
      baseline[r.plant.id] = r.fpy;
    });
    return plantTrend(baseline, {
      days: 30,
      variance: 0.04,
      seed: 23,
      decimals: 1,
    });
  }, [rows]);

  const pieData = [
    { name: "Passed", y: totalPassed },
    { name: "Scrap", y: totalScrap },
    { name: "Rework", y: totalRework },
  ];

  return (
    <div className="global-d-flex global-flex-col" style={{ gap: "var(--spacing-04)" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "var(--spacing-03)",
        }}
      >
        <KpiCard
          label="First Pass Yield"
          value={`${groupFPY.toFixed(1)}%`}
          accent={
            groupFPY >= 97 ? "running" : groupFPY >= 95 ? "warning" : "down"
          }
          icon={<ShieldCheck size={16} />}
          hint="target ≥97%"
        />
        <KpiCard
          label="Passed"
          value={totalPassed.toLocaleString()}
          unit="units"
          accent="running"
          hint={`${((totalPassed / Math.max(1, totalProduced)) * 100).toFixed(1)}% of output`}
        />
        <KpiCard
          label="Rejected"
          value={totalRejects.toLocaleString()}
          unit="units"
          accent="down"
          icon={<XOctagon size={16} />}
          hint={`${totalScrap} scrap · ${totalRework} rework · ${rows.reduce((s, r) => s + r.events, 0)} events`}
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
          title="FPY · last 30 days · by plant"
          data={fpyTrend}
          plants={rows.map((r) => ({
            id: r.plant.id,
            name: r.plant.name,
            code: r.plant.name.replace(" Plant", ""),
          }))}
          yFormat={(v) => `${Math.round(v)}%`}
          ucl={99}
          lcl={95}
        />

        <PieChart
          title="Output mix · Group"
          data={pieData}
          donut
          innerSize="55%"
          showLegend
          legendPosition="bottom"
          showDataLabels
          showDataLabelPercentage
        />
      </div>

      <PlantRanking
        title="Plant Ranking · First-Pass Yield"
        hint="best → worst"
        onPick={onPickPlant}
        rows={rows.map((r) => ({
          plantId: r.plant.id,
          name: r.plant.name,
          location: r.plant.location,
          value: r.fpy,
          formatted: `${r.fpy.toFixed(1)}%`,
          meta:
            r.topReason && r.topReason !== "—"
              ? `top: ${r.topReason}`
              : r.product,
          trend: fpyTrend.map((p) => p[r.plant.id] as number),
        }))}
      />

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
                <TableHeaderCell>FPY</TableHeaderCell>
                <TableHeaderCell>Rejection</TableHeaderCell>
                <TableHeaderCell>Scrap</TableHeaderCell>
                <TableHeaderCell>Rework</TableHeaderCell>
                <TableHeaderCell>Top reason</TableHeaderCell>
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
                  <TableCell>
                    <span
                      style={{
                        color:
                          r.status === "red"
                            ? "var(--text-error-default)"
                            : r.status === "amber"
                              ? "var(--text-warning-default)"
                              : "var(--text-positive-default)",
                      }}
                    >
                      {r.fpy.toFixed(1)}%
                    </span>
                  </TableCell>
                  <TableCell>{r.rejects}</TableCell>
                  <TableCell>
                    <span style={{ color: "var(--text-error-default)" }}>
                      {r.scrap}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span style={{ color: "var(--text-warning-default)" }}>
                      {r.rework}
                    </span>
                  </TableCell>
                  <TableCell>{r.topReason}</TableCell>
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
  const search = Route.useSearch();
  const [lineId, setLineId] = useState<string | undefined>(
    search.line &&
      LINES.some((l) => l.id === search.line && l.plantId === plantId)
      ? search.line
      : undefined,
  );

  const { machines, rejEvents } = useMemo(() => {
    const plantLineIds = new Set(
      LINES.filter((l) => l.plantId === plantId).map((l) => l.id),
    );
    const activeLineIds = lineId ? new Set([lineId]) : plantLineIds;
    const ms = MACHINES.filter((m) => activeLineIds.has(m.lineId));
    const ids = new Set(ms.map((m) => m.id));
    return {
      machines: ms,
      rejEvents: REJECTION_EVENTS.filter((r) => ids.has(r.machineId)),
    };
  }, [plantId, lineId]);

  const running = machines.filter(
    (m) => m.status !== "idle" && m.status !== "down",
  );
  const fpy = running.length
    ? (running.reduce((s, m) => s + m.quality, 0) / running.length) * 100
    : 0;
  const eventTotals = rejEvents.reduce(
    (acc, e) => {
      acc[e.category] += e.qty;
      return acc;
    },
    { scrap: 0, rework: 0 },
  );
  const activeLineIds = lineId
    ? [lineId]
    : LINES.filter((l) => l.plantId === plantId).map((l) => l.id);
  const {
    produced: totalProduced,
    passed: totalPassed,
    rejected: totalRej,
  } = qualityBreakdown(activeLineIds, fpy);
  const eventRej = eventTotals.scrap + eventTotals.rework;
  const scrapShare = eventRej > 0 ? eventTotals.scrap / eventRej : 0.5;
  const totals = {
    scrap: Math.round(totalRej * scrapShare),
    rework: totalRej - Math.round(totalRej * scrapShare),
  };

  const pieData = [
    { name: "Passed", y: totalPassed },
    { name: "Scrap", y: totals.scrap },
    { name: "Rework", y: totals.rework },
  ];
  const perMachine: Record<string, number> = {};
  rejEvents.forEach((e) => {
    perMachine[e.machineId] = (perMachine[e.machineId] ?? 0) + e.qty;
  });

  return (
    <div className="global-d-flex global-flex-col" style={{ gap: "var(--spacing-04)" }}>
      <LineCarousel
        plantId={plantId}
        value={lineId}
        onChange={setLineId}
        kpiFor={(l) => ({
          label: "FPY",
          value: `${(l.quality * 100).toFixed(1)}%`,
          tone:
            l.quality >= 0.97 ? "green" : l.quality >= 0.95 ? "amber" : "red",
        })}
        outputFor={(l) => {
          const produced = l.outputNow;
          const passed = Math.round(produced * l.quality);
          return { now: passed, target: produced, label: "Passed" };
        }}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "var(--spacing-03)",
        }}
      >
        <KpiCard
          label={lineId ? "Line FPY" : "Plant FPY"}
          value={`${fpy.toFixed(1)}%`}
          accent={fpy >= 97 ? "running" : fpy >= 95 ? "warning" : "down"}
          icon={<ShieldCheck size={16} />}
          hint="target ≥97%"
        />
        <KpiCard
          label="Passed"
          value={totalPassed.toLocaleString()}
          unit="units"
          accent="running"
          hint={`${((totalPassed / Math.max(1, totalProduced)) * 100).toFixed(1)}% of output`}
        />
        <KpiCard
          label="Rejected"
          value={totalRej.toString()}
          unit="units"
          accent="down"
          icon={<XOctagon size={16} />}
          hint={`${totals.scrap} scrap · ${totals.rework} rework · ${rejEvents.length} events`}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "var(--spacing-04)",
        }}
      >
        <Card elevation="None" padding="spacing.5">
          <div
            className="BodyMediumSemibold"
            style={{ marginBottom: "var(--spacing-03)" }}
          >
            Machine-wise Rejection · Today
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
              gap: "var(--spacing-02)",
            }}
          >
            {machines.map((m) => {
              const qty = perMachine[m.id] ?? 0;
              const tone =
                qty > 20
                  ? "var(--text-error-default)"
                  : qty > 0
                    ? "var(--text-warning-default)"
                    : "var(--text-gray-secondary)";
              return (
                <Link
                  key={m.id}
                  to="/rejection"
                  search={
                    {
                      plant: plantId,
                      line: m.lineId,
                      machine: m.id,
                    } as never
                  }
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <Card
                    elevation="None"
                    isHoverable
                    padding="spacing.3"
                    style={{ border: "var(--fds-border-subtle)" }}
                  >
                    <div
                      className="BodyXSmallMedium"
                      style={{
                        color: "var(--text-gray-tertiary)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {lineById(m.lineId)?.name}
                    </div>
                    <div
                      className="BodyXSmallSemibold"
                      style={{ lineHeight: 1.3, marginTop: 2 }}
                    >
                      {m.name}
                    </div>
                    <div
                      className="HeadingSmallSemibold"
                      style={{
                        marginTop: "var(--spacing-02)",
                        color: tone,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {qty}
                    </div>
                    <div
                      className="BodyXSmallMedium"
                      style={{
                        color: "var(--text-gray-tertiary)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      rejected
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </Card>

        <div
          className="global-d-flex global-flex-col"
          style={{ gap: "var(--spacing-03)" }}
        >
          <PieChart
            title="Output mix"
            data={pieData}
            donut
            innerSize="55%"
            showLegend
            legendPosition="bottom"
            showDataLabels
            showDataLabelPercentage
          />
          <Card elevation="None" padding="spacing.3">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "var(--spacing-02)",
                textAlign: "center",
              }}
            >
              <Tally
                value={totalPassed.toLocaleString()}
                label="Passed"
                color="var(--text-positive-default)"
              />
              <Tally
                value={String(totals.rework)}
                label="Rework"
                color="var(--text-warning-default)"
              />
              <Tally
                value={String(totals.scrap)}
                label="Scrapped"
                color="var(--text-error-default)"
              />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function AnalysisTab({ plantId }: { plantId?: string }) {
  const [drill, setDrill] = useState<string | null>(null);

  const data = useMemo(() => {
    const plantLineIds = plantId
      ? new Set(
          LINES.filter((l) => l.plantId === plantId).map((l) => l.id),
        )
      : new Set(LINES.map((l) => l.id));
    const machineIds = new Set(
      MACHINES.filter((m) => plantLineIds.has(m.lineId)).map((m) => m.id),
    );
    const evs = REJECTION_EVENTS.filter((e) => machineIds.has(e.machineId));
    const byReason: Record<string, number> = {};
    evs.forEach((e) => {
      byReason[e.reason] = (byReason[e.reason] ?? 0) + e.qty;
    });
    return Object.entries(byReason)
      .sort((a, b) => b[1] - a[1])
      .map(([name, y]) => ({ name, y }));
  }, [plantId]);

  const drillData = useMemo(() => {
    if (!drill) return [];
    const plantLineIds = plantId
      ? new Set(
          LINES.filter((l) => l.plantId === plantId).map((l) => l.id),
        )
      : new Set(LINES.map((l) => l.id));
    const evs = REJECTION_EVENTS.filter(
      (e) =>
        e.reason === drill &&
        MACHINES.some(
          (m) => m.id === e.machineId && plantLineIds.has(m.lineId),
        ),
    );
    const byMachine: Record<string, { qty: number; machine: string; line: string }> = {};
    evs.forEach((e) => {
      const m = MACHINES.find((mm) => mm.id === e.machineId);
      const ln = m ? lineById(m.lineId) : undefined;
      const key = e.machineId;
      if (!byMachine[key])
        byMachine[key] = {
          qty: 0,
          machine: m?.name ?? key,
          line: ln?.name ?? "",
        };
      byMachine[key].qty += e.qty;
    });
    return Object.values(byMachine).sort((a, b) => b.qty - a.qty);
  }, [drill, plantId]);

  return (
    <>
      {data.length === 0 ? (
        <Card elevation="None" padding="spacing.5">
          <div
            className="BodySmallRegular"
            style={{ color: "var(--text-gray-tertiary)" }}
          >
            No rejection events recorded for the selected scope.
          </div>
        </Card>
      ) : (
        <PieChart
          title={`Rejection Reasons · ${plantId ? plantById(plantId)?.name : "All Plants"}`}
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
          <span className="BodyLargeSemibold">{drill} · per machine</span>
        </DrawerHeader>
        <DrawerBody>
          <Table data={{ nodes: drillData.map((r, i) => ({ id: `${i}-${r.machine}`, ...r })) }}>
            {(items) => (
              <>
                <TableHeader>
                  <TableHeaderRow>
                    <TableHeaderCell>Machine</TableHeaderCell>
                    <TableHeaderCell>Line</TableHeaderCell>
                    <TableHeaderCell>Qty</TableHeaderCell>
                  </TableHeaderRow>
                </TableHeader>
                <TableBody>
                  {items.map((r) => (
                    <TableRow key={r.id} item={r}>
                      <TableCell>{r.machine}</TableCell>
                      <TableCell>{r.line}</TableCell>
                      <TableCell>{r.qty}</TableCell>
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

function Tally({
  value,
  label,
  color,
}: {
  value: string;
  label: string;
  color: string;
}) {
  return (
    <div>
      <div
        className="BodyLargeSemibold"
        style={{ color, fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </div>
      <div
        className="BodyXSmallMedium"
        style={{
          color: "var(--text-gray-tertiary)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
        }}
      >
        {label}
      </div>
    </div>
  );
}

