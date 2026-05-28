import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { AlertTriangle, Gauge, Timer, Wrench, Calendar } from "lucide-react";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Tabs, TabItem } from "@faclon-labs/design-sdk/Tabs";
import { ColumnChart } from "@faclon-labs/design-sdk/ColumnChart";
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
  PLANTS,
  LINES,
  MACHINES,
  plantTrend,
  DOWNTIME_EVENTS,
} from "@/lib/mock-data";
import { KpiCard } from "@/components/KpiCard";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PlantRanking } from "@/components/PlantRanking";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import { RecommendationsTable } from "@/components/RecommendationsTable";
import { MAINTENANCE_RECS, STANDARD_COLUMNS } from "@/data/recommendations";
import {
  DateRangePicker,
  DEFAULT_RANGE,
  type DateRange,
} from "@/components/DateRangePicker";

const maintenanceSearch = z.object({
  plant: z.string().optional(),
  line: z.string().optional(),
});

export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Maintenance — FMCG MES" }] }),
  validateSearch: maintenanceSearch,
  component: MaintenancePage,
});

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}
const r = (seed: string, lo: number, hi: number) =>
  lo + hash(seed) * (hi - lo);

type Kpi = {
  availability: number;
  active: boolean;
  downtimeMin: number;
  events: number;
  openEvents: number;
  mttr: number;
  mtbf: number;
};

const SHIFT_MIN_MONTH = 480 * 30;

function machineKpi(machineId: string): Kpi {
  const m = MACHINES.find((mm) => mm.id === machineId);
  const availability = m?.availability ?? 0;
  const active = !!m && m.status !== "down" && m.status !== "idle";
  const downtimeMin = Math.round((1 - availability) * SHIFT_MIN_MONTH);
  const events = Math.max(1, Math.round(r(machineId + "ev", 2, 18)));
  const openEvents = Math.round(r(machineId + "op", 0, 1.49));
  const mttr = events > 0 ? +(downtimeMin / events).toFixed(1) : 0;
  const upMin = SHIFT_MIN_MONTH - downtimeMin;
  const mtbf = events > 0 ? +(upMin / 60 / events).toFixed(1) : 0;
  return { availability, active, downtimeMin, events, openEvents, mttr, mtbf };
}

function aggregateKpi(kpis: Kpi[]): Kpi {
  if (!kpis.length)
    return {
      availability: 0,
      active: false,
      downtimeMin: 0,
      events: 0,
      openEvents: 0,
      mttr: 0,
      mtbf: 0,
    };
  const activeKpis = kpis.filter((k) => k.active);
  const availability = activeKpis.length
    ? +(
        activeKpis.reduce((s, k) => s + k.availability, 0) /
        activeKpis.length
      ).toFixed(3)
    : 0;
  const downtimeMin = kpis.reduce((s, k) => s + k.downtimeMin, 0);
  const events = kpis.reduce((s, k) => s + k.events, 0);
  const openEvents = kpis.reduce((s, k) => s + k.openEvents, 0);
  const mttr = events > 0 ? +(downtimeMin / events).toFixed(1) : 0;
  const totalUp = kpis.length * SHIFT_MIN_MONTH - downtimeMin;
  const mtbf = events > 0 ? +(totalUp / 60 / events).toFixed(1) : 0;
  const anyActive = kpis.some((k) => k.active);
  return {
    availability,
    active: anyActive,
    downtimeMin,
    events,
    openEvents,
    mttr,
    mtbf,
  };
}

type PlantRow = {
  id: string;
  name: string;
  location: string;
  kpi: Kpi;
  lineCount: number;
};

function buildPlantRows(plantFilter?: string): PlantRow[] {
  return PLANTS.filter((p) => !plantFilter || p.id === plantFilter).map(
    (p) => {
      const ls = LINES.filter((l) => l.plantId === p.id);
      const ms = MACHINES.filter((m) => ls.some((l) => l.id === m.lineId));
      const kpi = aggregateKpi(ms.map((m) => machineKpi(m.id)));
      return {
        id: p.id,
        name: p.name,
        location: p.location,
        kpi,
        lineCount: ls.length,
      };
    },
  );
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function MaintenancePage() {
  const loading = useInitialLoad(400);
  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);
  const [tab, setTab] = useState<string>("live");
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/maintenance" });
  const plantId =
    search.plant && PLANTS.some((p) => p.id === search.plant)
      ? search.plant
      : undefined;
  const setPlant = (id: string | undefined) =>
    navigate({ search: (id ? { plant: id } : {}) as never });

  if (loading) return <PageSkeleton />;

  return (
    <div
      className="global-d-flex global-flex-col"
      style={{ gap: "var(--spacing-04)", padding: "var(--spacing-07)" }}
    >
      <Tabs value={tab} onChange={setTab}>
        <TabItem value="live" label="Live" />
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

      {tab === "live" && (
        <LiveView plantId={plantId} onPickPlant={setPlant} />
      )}
      {tab === "recommend" && (
        <RecommendationsTable
          title="Top Maintenance Recommendations"
          rows={MAINTENANCE_RECS}
          columns={STANDARD_COLUMNS}
          plantId={plantId}
        />
      )}
    </div>
  );
}

function LiveView({
  plantId,
  onPickPlant,
}: {
  plantId?: string;
  onPickPlant: (id: string) => void;
}) {
  const rows = useMemo(() => buildPlantRows(), []);
  const scoped = useMemo(
    () => (plantId ? rows.filter((r) => r.id === plantId) : rows),
    [plantId, rows],
  );
  const totals = useMemo(
    () => aggregateKpi(scoped.map((r) => r.kpi)),
    [scoped],
  );

  const availTrend = useMemo(() => {
    const baseline: Record<string, number> = {};
    scoped.forEach((r) => {
      baseline[r.id] = r.kpi.availability * 100;
    });
    return plantTrend(baseline, {
      days: 30,
      variance: 0.05,
      seed: 17,
      decimals: 1,
    });
  }, [scoped]);

  const downtimePareto = useMemo(() => {
    const inScope = (mid: string) => {
      const m = MACHINES.find((mm) => mm.id === mid);
      if (!m) return false;
      if (plantId)
        return LINES.find((l) => l.id === m.lineId)?.plantId === plantId;
      return true;
    };
    const buckets: Record<string, number> = {};
    DOWNTIME_EVENTS.filter((d) => inScope(d.machineId)).forEach((d) => {
      const k = d.reason ?? d.category ?? "Unassigned";
      buckets[k] = (buckets[k] ?? 0) + d.duration;
    });
    return Object.entries(buckets)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [plantId]);

  return (
    <div className="global-d-flex global-flex-col" style={{ gap: "var(--spacing-04)" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "var(--spacing-03)",
        }}
      >
        <KpiCard
          label="Availability"
          value={pct(totals.availability)}
          accent={
            totals.availability >= 0.9
              ? "running"
              : totals.availability >= 0.8
                ? "warning"
                : "down"
          }
          icon={<Gauge size={16} />}
          hint="active machines · 30d"
        />
        <KpiCard
          label="Downtime"
          value={totals.downtimeMin.toLocaleString()}
          unit="min"
          accent="warning"
          icon={<AlertTriangle size={16} />}
          hint={`${totals.events} events · 30d`}
        />
        <KpiCard
          label="MTBF"
          value={`${totals.mtbf} h`}
          accent="primary"
          icon={<Timer size={16} />}
          hint="mean time between failures"
        />
        <KpiCard
          label="MTTR"
          value={`${totals.mttr} min`}
          accent={totals.mttr <= 60 ? "running" : "warning"}
          icon={<Wrench size={16} />}
          hint="mean time to repair"
        />
        <KpiCard
          label="Open Events"
          value={totals.openEvents.toString()}
          accent={totals.openEvents === 0 ? "running" : "down"}
          icon={<Calendar size={16} />}
          hint="currently active"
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
          title="Availability · last 30 days · by plant"
          data={availTrend}
          plants={scoped.map((r) => ({
            id: r.id,
            name: r.name,
            code: r.name.replace(" Plant", ""),
          }))}
          yFormat={(v) => `${Math.round(v)}%`}
          ucl={95}
          lcl={80}
        />

        <PlantRanking
          title="Plant Ranking · Availability"
          hint="best → worst"
          onPick={onPickPlant}
          rows={rows.map((r) => ({
            plantId: r.id,
            name: r.name,
            location: r.location,
            value: r.kpi.availability,
            formatted: pct(r.kpi.availability),
            meta: `${r.kpi.events} events`,
            trend: availTrend.map((p) => p[r.id] as number),
          }))}
        />
      </div>

      {downtimePareto.length === 0 ? (
        <Card elevation="None" padding="spacing.5">
          <div
            className="BodySmallRegular"
            style={{ color: "var(--text-gray-tertiary)" }}
          >
            No downtime recorded for the selected scope.
          </div>
        </Card>
      ) : (
        <ColumnChart
          title="Downtime Pareto · by reason"
          categories={downtimePareto.map(([k]) => k)}
          series={[
            {
              name: "Downtime (min)",
              data: downtimePareto.map(([, v]) => v),
              color: "var(--background-warning-default)",
            },
          ]}
          showLegend={false}
          showDataLabels
          yAxisUnit="m"
        />
      )}

      <Table
        data={{ nodes: rows }}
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
                <TableHeaderCell>Avail %</TableHeaderCell>
                <TableHeaderCell>Lines</TableHeaderCell>
                <TableHeaderCell>Downtime (min)</TableHeaderCell>
                <TableHeaderCell>Events</TableHeaderCell>
                <TableHeaderCell>Open</TableHeaderCell>
                <TableHeaderCell>MTBF (h)</TableHeaderCell>
                <TableHeaderCell>MTTR (min)</TableHeaderCell>
              </TableHeaderRow>
            </TableHeader>
            <TableBody>
              {items.map((r) => (
                <TableRow
                  key={r.id}
                  item={r}
                  onClick={() => onPickPlant(r.id)}
                >
                  <TableCell>
                    <div>
                      <div className="BodySmallSemibold">{r.name}</div>
                      <div
                        className="BodyXSmallRegular"
                        style={{
                          color: "var(--text-gray-tertiary)",
                        }}
                      >
                        {r.location}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      style={{
                        color:
                          r.kpi.availability >= 0.9
                            ? "var(--text-positive-default)"
                            : r.kpi.availability >= 0.8
                              ? "var(--text-warning-default)"
                              : "var(--text-error-default)",
                      }}
                    >
                      {pct(r.kpi.availability)}
                    </span>
                  </TableCell>
                  <TableCell>{r.lineCount}</TableCell>
                  <TableCell>{r.kpi.downtimeMin.toLocaleString()}</TableCell>
                  <TableCell>{r.kpi.events}</TableCell>
                  <TableCell>
                    {r.kpi.openEvents > 0 ? (
                      <span
                        style={{ color: "var(--text-error-default)" }}
                      >
                        {r.kpi.openEvents}
                      </span>
                    ) : (
                      <span
                        style={{ color: "var(--text-gray-tertiary)" }}
                      >
                        —
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{r.kpi.mtbf}</TableCell>
                  <TableCell>{r.kpi.mttr}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        )}
      </Table>
    </div>
  );
}

