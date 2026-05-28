import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Shield, ShieldCheck, AlertTriangle, HardHat } from "lucide-react";
import { Tabs, TabItem } from "@faclon-labs/design-sdk/Tabs";
import { AreaChart } from "@faclon-labs/design-sdk/AreaChart";
import {
  Table,
  TableHeader,
  TableHeaderRow,
  TableHeaderCell,
  TableBody,
  TableRow,
  TableCell,
} from "@faclon-labs/design-sdk/Table";

import { KpiCard } from "@/components/KpiCard";
import { PlantTrendChart } from "@/components/PlantTrendChart";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import {
  SafetyIncidentsModal,
  type IncidentCategory,
} from "@/components/SafetyIncidentsModal";
import { RecommendationsTable } from "@/components/RecommendationsTable";
import { SAFETY_RECS, STANDARD_COLUMNS } from "@/data/recommendations";
import {
  DateRangePicker,
  DEFAULT_RANGE,
  type DateRange,
} from "@/components/DateRangePicker";
import { PLANTS, SAFETY_BY_PLANT, plantById, plantTrend } from "@/lib/mock-data";

const search = z.object({
  plant: z.string().optional(),
  line: z.string().optional(),
});

export const Route = createFileRoute("/safety")({
  head: () => ({ meta: [{ title: "Safety — FMCG MES" }] }),
  validateSearch: search,
  component: SafetyPage,
});

const STATUS_TEXT = {
  red: "var(--text-error-default)",
  amber: "var(--text-warning-default)",
  green: "var(--text-positive-default)",
} as const;

function statusFor(
  v: number,
  thresholds: { red: (v: number) => boolean; amber: (v: number) => boolean },
) {
  return thresholds.red(v)
    ? "red"
    : thresholds.amber(v)
      ? "amber"
      : "green";
}

function SafetyPage() {
  const loading = useInitialLoad(400);
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/safety" });
  const plantId =
    s.plant && PLANTS.some((p) => p.id === s.plant) ? s.plant : undefined;
  const setPlant = (id: string | undefined) =>
    navigate({ search: (id ? { plant: id } : {}) as never });
  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);
  const [tab, setTab] = useState<string>("live");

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
          title={`Top Safety Recommendations · ${plantId ? plantById(plantId)?.name : "All Plants"}`}
          rows={SAFETY_RECS}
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
  const [modal, setModal] = useState<{
    category: IncidentCategory;
    count: number;
  } | null>(null);
  const openModal = (category: IncidentCategory, count: number) =>
    setModal({ category, count });

  const rows = useMemo(
    () =>
      PLANTS.map((p) => {
        const k = SAFETY_BY_PLANT[p.id];
        return {
          plant: p,
          ...k,
          violationsStatus: statusFor(k.violations30d, {
            red: (v) => v > 15,
            amber: (v) => v > 5,
          }),
          incidentsStatus: statusFor(k.incidents30d, {
            red: (v) => v > 5,
            amber: (v) => v > 2,
          }),
          ltifrStatus: statusFor(k.ltifr, {
            red: (v) => v > 1.0,
            amber: (v) => v > 0.5,
          }),
          ppeStatus: statusFor(k.ppe, {
            red: (v) => v < 90,
            amber: (v) => v < 95,
          }),
        };
      }),
    [],
  );

  const scoped = plantId
    ? rows.filter((r) => r.plant.id === plantId)
    : rows;

  const totalViolations = scoped.reduce(
    (s, r) => s + r.violations30d,
    0,
  );
  const totalIncidents = scoped.reduce((s, r) => s + r.incidents30d, 0);
  const totalNear = scoped.reduce((s, r) => s + r.nearMiss, 0);
  const avgPPE = Math.round(
    scoped.reduce((s, r) => s + r.ppe, 0) / Math.max(1, scoped.length),
  );

  const incidentsTrend = useMemo(() => {
    const baseline: Record<string, number> = {};
    scoped.forEach((r) => {
      baseline[r.plant.id] = r.incidents30d;
    });
    return plantTrend(baseline, {
      days: 30,
      variance: 0.4,
      seed: 41,
      decimals: 1,
    });
  }, [scoped]);

  const nearMonths = Array.from({ length: 6 }, (_, i) =>
    new Date(2025, 11 + i, 1).toLocaleString("default", { month: "short" }),
  );
  const nearValues = Array.from(
    { length: 6 },
    (_, i) => 110 + i * 8 + Math.round(Math.sin(i) * 12),
  );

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
          label="Violations · 30d"
          value={totalViolations.toString()}
          accent={
            totalViolations <= 15
              ? "running"
              : totalViolations <= 30
                ? "warning"
                : "down"
          }
          icon={<Shield size={16} />}
          hint="PPE · permit · SOP breaches"
          onClick={() => openModal("violations", totalViolations)}
          drillHint={`View ${totalViolations} violations`}
        />
        <KpiCard
          label="Incidents · 30d"
          value={totalIncidents.toString()}
          accent={
            totalIncidents <= 5
              ? "running"
              : totalIncidents <= 15
                ? "warning"
                : "down"
          }
          icon={<ShieldCheck size={16} />}
          hint="first-aid + recordable cases"
          onClick={() => openModal("incidents", totalIncidents)}
          drillHint="View incident records"
        />
        <KpiCard
          label="Near-miss · 30d"
          value={totalNear.toString()}
          accent="running"
          icon={<AlertTriangle size={16} />}
          hint="target ≥30/plant · higher = better"
          onClick={() => openModal("nearMiss", totalNear)}
          drillHint={`View ${totalNear} near-miss reports`}
        />
        <KpiCard
          label="PPE Compliance"
          value={`${avgPPE}%`}
          accent={avgPPE >= 95 ? "running" : "warning"}
          icon={<HardHat size={16} />}
          hint="target ≥95%"
          onClick={() => openModal("ppe", 100 - avgPPE)}
          drillHint={`View ${100 - avgPPE} non-compliance records`}
        />
      </div>

      <SafetyIncidentsModal
        category={modal?.category ?? null}
        count={modal?.count ?? 0}
        open={modal !== null}
        onOpenChange={(o) => {
          if (!o) setModal(null);
        }}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "var(--spacing-04)",
        }}
      >
        <PlantTrendChart
          title="Incidents · last 30 days · by plant"
          data={incidentsTrend}
          plants={scoped.map((r) => ({
            id: r.plant.id,
            name: r.plant.name,
            code: r.plant.name.replace(" Plant", ""),
          }))}
          ucl={5}
          lcl={0}
        />

        <AreaChart
          title="Near-miss Reporting · 6 months"
          categories={nearMonths}
          series={[
            {
              name: "Near-miss",
              data: nearValues,
              color: "var(--background-positive-default)",
            },
          ]}
          showLegend={false}
          smooth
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
                <TableHeaderCell>Incidents</TableHeaderCell>
                <TableHeaderCell>Violations</TableHeaderCell>
                <TableHeaderCell>LTIFR</TableHeaderCell>
                <TableHeaderCell>Near-miss</TableHeaderCell>
                <TableHeaderCell>PPE %</TableHeaderCell>
                <TableHeaderCell>Open CAPA</TableHeaderCell>
                <TableHeaderCell>Permits</TableHeaderCell>
                <TableHeaderCell>Training %</TableHeaderCell>
              </TableHeaderRow>
            </TableHeader>
            <TableBody>
              {items.map((r) => (
                <TableRow
                  key={r.id}
                  item={r}
                  onClick={() => onPickPlant(r.plant.id)}
                >
                  <TableCell>{r.plant.name}</TableCell>
                  <TableCell>
                    <span
                      style={{
                        color:
                          STATUS_TEXT[
                            r.incidentsStatus as keyof typeof STATUS_TEXT
                          ],
                      }}
                    >
                      {r.incidents30d}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      style={{
                        color:
                          STATUS_TEXT[
                            r.violationsStatus as keyof typeof STATUS_TEXT
                          ],
                      }}
                    >
                      {r.violations30d}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      style={{
                        color:
                          STATUS_TEXT[
                            r.ltifrStatus as keyof typeof STATUS_TEXT
                          ],
                      }}
                    >
                      {r.ltifr.toFixed(2)}
                    </span>
                  </TableCell>
                  <TableCell>{r.nearMiss}</TableCell>
                  <TableCell>
                    <span
                      style={{
                        color:
                          STATUS_TEXT[
                            r.ppeStatus as keyof typeof STATUS_TEXT
                          ],
                      }}
                    >
                      {r.ppe}%
                    </span>
                  </TableCell>
                  <TableCell>
                    {r.openCAPA}
                    {r.overdueCAPA > 0 && (
                      <span
                        style={{
                          color: "var(--text-error-default)",
                          marginLeft: 4,
                        }}
                      >
                        ·{r.overdueCAPA}o
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.activePermits}
                    {r.expiredPermits > 0 && (
                      <span
                        style={{
                          color: "var(--text-error-default)",
                          marginLeft: 4,
                        }}
                      >
                        ·{r.expiredPermits}x
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{r.trainingCurrent}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        )}
      </Table>
    </div>
  );
}

