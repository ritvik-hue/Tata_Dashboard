import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  Calendar,
  GitBranch,
  ShieldCheck,
  ShieldAlert,
  Wrench,
  XOctagon,
  TrendingUp,
  Gauge,
  Factory,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { z } from "zod";
import { Card } from "@faclon-labs/design-sdk/Card";
import { Button } from "@faclon-labs/design-sdk/Button";
import { ColumnChart } from "@faclon-labs/design-sdk/ColumnChart";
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
import { StatusPill } from "@/components/StatusPill";
import { PlantRanking } from "@/components/PlantRanking";
import { PageSkeleton, useInitialLoad } from "@/components/PageSkeleton";
import { PlantSelector } from "@/components/PlantSelector";
import {
  PLANTS,
  LINES,
  MACHINES,
  PLAN,
  DOWNTIME_EVENTS,
  REJECTION_EVENTS,
  SAFETY_BY_PLANT,
  oeeBy,
  oeeByPlant,
  lineById,
  plantById,
  trendData,
  plantTrend,
} from "@/lib/mock-data";
import { useShift } from "@/lib/shift";

const searchSchema = z.object({
  plant: z.string().optional(),
});

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Plant — FMCG MES" }] }),
  validateSearch: searchSchema,
  component: PlantPage,
});

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function PlantPage() {
  const loading = useInitialLoad(400);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const plantId =
    search.plant && PLANTS.some((p) => p.id === search.plant)
      ? search.plant
      : undefined;

  const setPlant = (id: string | undefined) => {
    navigate({ search: id ? { plant: id } : {} });
  };

  if (loading) return <PageSkeleton />;

  const plant = plantId ? plantById(plantId) : undefined;

  return (
    <div
      className="global-d-flex global-flex-col"
      style={{
        gap: "var(--spacing-06)",
        padding: "var(--spacing-07)",
      }}
    >
      <div
        className="global-d-flex"
        style={{
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--spacing-03)",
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
        <div
          className="global-d-flex"
          style={{ flexWrap: "wrap", gap: "var(--spacing-02)" }}
        >
          <QuickLink
            to="/planning"
            icon={<Calendar size={14} />}
            label="Planning"
          />
          <QuickLink to="/bpr" icon={<GitBranch size={14} />} label="BPR" />
          <QuickLink
            to="/production"
            icon={<Activity size={14} />}
            label="Live TV"
          />
        </div>
      </div>
      {plantId ? (
        <SinglePlantView plantId={plantId} />
      ) : (
        <AllPlantsView onPickPlant={setPlant} />
      )}
    </div>
  );
}

function AllPlantsView({
  onPickPlant,
}: {
  onPickPlant: (id: string) => void;
}) {
  const { factor } = useShift();
  const networkRaw = oeeByPlant();
  const network = {
    oee: networkRaw.oee * factor,
    a: networkRaw.a * factor,
    p: networkRaw.p,
    q: networkRaw.q,
  };
  const allOpenDowntime = DOWNTIME_EVENTS.filter((d) => !d.endTime);
  const totalDowntimeMin = Math.round(
    allOpenDowntime.reduce((s, d) => s + d.duration, 0) * (1 / factor),
  );
  const totalRej = Math.round(
    REJECTION_EVENTS.reduce((s, r) => s + r.qty, 0) * (1 / factor),
  );
  const rejEvents = REJECTION_EVENTS.length;
  const allTargetQty = PLAN.filter(
    (p) => p.status === "active" || p.status === "completed",
  ).reduce((s, p) => s + p.targetQty, 0);
  const allActualQty = Math.round(
    PLAN.filter((p) => p.status === "active" || p.status === "completed").reduce(
      (s, p) => s + p.actualQty,
      0,
    ) * factor,
  );
  const schedAttainment = allTargetQty > 0 ? allActualQty / allTargetQty : 0;
  const rejectRate = allActualQty > 0 ? totalRej / allActualQty : 0;
  const shiftMin = LINES.length * 480;
  const availabilityLoss = shiftMin > 0 ? totalDowntimeMin / shiftMin : 0;
  const totalIncidents30d = PLANTS.reduce(
    (s, p) => s + (SAFETY_BY_PLANT[p.id]?.incidents30d ?? 0),
    0,
  );
  const totalViolations30d = PLANTS.reduce(
    (s, p) => s + (SAFETY_BY_PLANT[p.id]?.violations30d ?? 0),
    0,
  );

  const plantRows = PLANTS.map((p) => {
    const lineIds = new Set(
      LINES.filter((l) => l.plantId === p.id).map((l) => l.id),
    );
    const oee = oeeByPlant(p.id);
    const plantPlans = PLAN.filter((pl) => lineIds.has(pl.lineId));
    const active = plantPlans.filter((pl) => pl.status === "active").length;
    const delayed = plantPlans.filter((pl) => pl.status === "delayed").length;
    const machineIds = new Set(
      MACHINES.filter((m) => lineIds.has(m.lineId)).map((m) => m.id),
    );
    const downtimeOpen = DOWNTIME_EVENTS.filter(
      (d) => !d.endTime && machineIds.has(d.machineId),
    );
    const downtimeMin = Math.round(
      downtimeOpen.reduce((s, d) => s + d.duration, 0) * (1 / factor),
    );
    const rejQty = Math.round(
      REJECTION_EVENTS.filter((r) => machineIds.has(r.machineId)).reduce(
        (s, r) => s + r.qty,
        0,
      ) * (1 / factor),
    );
    const target = plantPlans
      .filter((pl) => pl.status === "active" || pl.status === "completed")
      .reduce((s, pl) => s + pl.targetQty, 0);
    const actual = Math.round(
      plantPlans
        .filter((pl) => pl.status === "active" || pl.status === "completed")
        .reduce((s, pl) => s + pl.actualQty, 0) * factor,
    );
    const attain = target ? actual / target : 0;
    return {
      plant: p,
      oee: oee.oee * factor,
      a: oee.a * factor,
      p: oee.p,
      q: oee.q,
      lines: lineIds.size,
      activeBatches: active,
      delayedBatches: delayed,
      downtimeEvents: downtimeOpen.length,
      downtimeMin,
      rejQty,
      attain,
      product: LINES.find((l) => l.plantId === p.id)?.product ?? "—",
    };
  });

  const oeeCategories = plantRows.map((r) => r.plant.name.replace(" Plant", ""));
  const oeeValues = plantRows.map((r) => +(r.oee * 100).toFixed(1));
  const networkAvgOEE =
    plantRows.reduce((s, r) => s + r.oee, 0) / plantRows.length;

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "var(--spacing-04)",
        }}
      >
        <KpiCard
          label="OEE"
          value={pct(network.oee)}
          accent="primary"
          icon={<Gauge size={16} />}
          hint={`A ${pct(network.a)} · P ${pct(network.p)} · Q ${pct(network.q)}`}
          to="/production"
          drillHint="Open Production · all plants"
        />
        <KpiCard
          label="Production"
          value={`${allActualQty.toLocaleString()}`}
          unit={`/ ${allTargetQty.toLocaleString()} units`}
          accent={schedAttainment >= 0.85 ? "running" : "warning"}
          icon={<TrendingUp size={16} />}
          hint={`${pct(schedAttainment)} of plan`}
          to="/planning"
          drillHint="Open Planning · all plants"
        />
        <KpiCard
          label="Downtime"
          value={totalDowntimeMin}
          unit="min"
          accent="warning"
          icon={<AlertTriangle size={16} />}
          hint={`${allOpenDowntime.length} open · ${pct(availabilityLoss)} availability loss`}
          to="/downtime"
          drillHint="Open Downtime logger · all plants"
        />
        <KpiCard
          label="Rejection"
          value={totalRej}
          unit="units"
          accent="down"
          icon={<XOctagon size={16} />}
          hint={`${pct(rejectRate)} reject rate · ${rejEvents} events`}
          to="/rejection"
          drillHint="Open Rejection logger · all plants"
        />
        <KpiCard
          label="Incidents · 30d"
          value={totalIncidents30d}
          accent={
            totalIncidents30d >= 10
              ? "down"
              : totalIncidents30d >= 5
                ? "warning"
                : "running"
          }
          icon={<ShieldAlert size={16} />}
          hint={`${totalViolations30d} violations · 30d`}
          to="/safety"
          drillHint="Open Safety · all plants"
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "var(--spacing-04)",
        }}
      >
        <ColumnChart
          title="OEE by Plant"
          duration={`Avg ${pct(networkAvgOEE)}`}
          categories={oeeCategories}
          series={[{ name: "OEE", data: oeeValues }]}
          yAxisUnit="%"
          showLegend={false}
          showDataLabels
          dataLabelFormat="{point.y}%"
          onPointClick={(ctx) => {
            const idx = ctx.pointIndex;
            const target = plantRows[idx]?.plant.id;
            if (target) onPickPlant(target);
          }}
        />

        <PlantRanking
          title="Plant Ranking · OEE"
          hint="best → worst"
          onPick={onPickPlant}
          rows={(() => {
            const baseline: Record<string, number> = {};
            plantRows.forEach((r) => {
              baseline[r.plant.id] = r.oee * 100;
            });
            const tr = plantTrend(baseline, {
              days: 30,
              variance: 0.07,
              seed: 11,
              decimals: 1,
            });
            return plantRows.map((r) => ({
              plantId: r.plant.id,
              name: r.plant.name,
              location: r.plant.location,
              value: r.oee,
              formatted: pct(r.oee),
              meta: r.product,
              trend: tr.map((p) => p[r.plant.id] as number),
            }));
          })()}
        />
      </div>

      <Table
        data={{ nodes: plantRows.map((r) => ({ id: r.plant.id, ...r })) }}
        toolbar={
          <div style={{ padding: "var(--spacing-03) var(--spacing-04)" }}>
            <span className="BodyMediumSemibold">Plants</span>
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
                <TableHeaderCell>Plan %</TableHeaderCell>
                <TableHeaderCell>Batches</TableHeaderCell>
                <TableHeaderCell>Downtime</TableHeaderCell>
                <TableHeaderCell>Rejects</TableHeaderCell>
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
                    <span
                      style={{
                        color:
                          r.attain >= 0.85
                            ? "var(--text-positive-default)"
                            : r.attain >= 0.6
                              ? "var(--text-warning-default)"
                              : "var(--text-error-default)",
                      }}
                    >
                      {pct(r.attain)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {r.activeBatches}
                    {r.delayedBatches > 0 && (
                      <span
                        style={{
                          color: "var(--text-warning-default)",
                          marginLeft: 4,
                        }}
                      >
                        ·{r.delayedBatches}d
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.downtimeEvents > 0 ? (
                      <span
                        style={{ color: "var(--text-warning-default)" }}
                      >
                        {r.downtimeEvents} · {r.downtimeMin}m
                      </span>
                    ) : (
                      <span
                        style={{ color: "var(--text-gray-tertiary)" }}
                      >
                        —
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.rejQty > 0 ? (
                      r.rejQty
                    ) : (
                      <span
                        style={{ color: "var(--text-gray-tertiary)" }}
                      >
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

      <RoleGrid />
    </>
  );
}

function SinglePlantView({ plantId }: { plantId: string }) {
  const { factor } = useShift();
  const lines = LINES.filter((l) => l.plantId === plantId);
  const lineIds = new Set(lines.map((l) => l.id));
  const machines = MACHINES.filter((m) => lineIds.has(m.lineId));
  const machineIds = new Set(machines.map((m) => m.id));

  const oeeRaw = oeeByPlant(plantId);
  const oee = {
    oee: oeeRaw.oee * factor,
    a: oeeRaw.a * factor,
    p: oeeRaw.p,
    q: oeeRaw.q,
  };
  const plantPlans = PLAN.filter((p) => lineIds.has(p.lineId));
  const activeBatches = plantPlans.filter((p) => p.status === "active").length;
  const openDowntime = DOWNTIME_EVENTS.filter(
    (d) => !d.endTime && machineIds.has(d.machineId),
  );
  const downtimeMin = Math.round(
    openDowntime.reduce((s, d) => s + d.duration, 0) * (1 / factor),
  );
  const totalRejQty = Math.round(
    REJECTION_EVENTS.filter((r) => machineIds.has(r.machineId)).reduce(
      (s, r) => s + r.qty,
      0,
    ) * (1 / factor),
  );
  const rejCount = REJECTION_EVENTS.filter((r) =>
    machineIds.has(r.machineId),
  ).length;
  const trend = trendData(14);
  const criticalMachines = machines.filter((m) => m.critical).slice(0, 8);
  const safety = SAFETY_BY_PLANT[plantId];
  const incidents30d = safety?.incidents30d ?? 0;
  const violations30d = safety?.violations30d ?? 0;

  const trendCategories = trend.map(
    (t) => (t as { label: string }).label,
  );
  const trendValues = trend.map(
    (t) => +(((t as { OEE: number }).OEE) * 100).toFixed(1),
  );

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "var(--spacing-04)",
        }}
      >
        <KpiCard
          label="Plant OEE"
          value={pct(oee.oee)}
          accent="primary"
          icon={<Gauge size={16} />}
          hint={`A ${pct(oee.a)} · P ${pct(oee.p)} · Q ${pct(oee.q)}`}
          to="/production"
          search={{ plant: plantId }}
          drillHint={`Open Production · ${plantById(plantId)?.name ?? ""}`}
        />
        <KpiCard
          label="Active Batches"
          value={activeBatches}
          accent="running"
          icon={<TrendingUp size={16} />}
          hint={`${lines.length} line${lines.length === 1 ? "" : "s"} online`}
          to="/planning"
          search={{ plant: plantId }}
          drillHint={`Open Planning · ${plantById(plantId)?.name ?? ""}`}
        />
        <KpiCard
          label="Open Downtime"
          value={openDowntime.length}
          accent="warning"
          icon={<AlertTriangle size={16} />}
          hint={`${downtimeMin} min total`}
          to="/downtime"
          search={{ plant: plantId }}
          drillHint={`Open Downtime logger · ${plantById(plantId)?.name ?? ""}`}
        />
        <KpiCard
          label="Rejection Today"
          value={totalRejQty}
          unit="units"
          accent="down"
          icon={<XOctagon size={16} />}
          hint={`${rejCount} events logged`}
          to="/rejection"
          search={{ plant: plantId }}
          drillHint={`Open Rejection logger · ${plantById(plantId)?.name ?? ""}`}
        />
        <KpiCard
          label="Incidents · 30d"
          value={incidents30d}
          accent={
            incidents30d >= 5
              ? "down"
              : incidents30d >= 2
                ? "warning"
                : "running"
          }
          icon={<ShieldAlert size={16} />}
          hint={`${violations30d} violations · 30d`}
          to="/safety"
          search={{ plant: plantId }}
          drillHint={`Open Safety · ${plantById(plantId)?.name ?? ""}`}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "var(--spacing-04)",
        }}
      >
        <AreaChart
          title="OEE Trend · 14 days"
          categories={trendCategories}
          series={[{ name: "OEE", data: trendValues }]}
          yAxisUnit="%"
          showLegend={false}
          smooth
        />

        <Card elevation="None" padding="spacing.5">
          <div
            className="BodyMediumSemibold"
            style={{ marginBottom: "var(--spacing-03)" }}
          >
            Lines
          </div>
          <div
            className="global-d-flex global-flex-col"
            style={{ gap: "var(--spacing-02)" }}
          >
            {lines.map((line) => {
              const ms = MACHINES.filter((m) => m.lineId === line.id);
              const lineOee = oeeBy(line.id).oee;
              const issue = ms.some(
                (m) => m.status === "down" || m.status === "warning",
              );
              return (
                <Link
                  key={line.id}
                  to="/bpr"
                  search={{ plant: plantId, line: line.id } as never}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <Card
                    elevation="None"
                    isHoverable
                    padding="spacing.4"
                    style={{
                      border: "var(--fds-border-subtle)",
                    }}
                  >
                    <div
                      className="global-d-flex"
                      style={{
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div className="BodySmallSemibold">{line.name}</div>
                        <div
                          className="BodyXSmallRegular"
                          style={{ color: "var(--text-gray-tertiary)" }}
                        >
                          {line.product} · {ms.length} machines
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div
                          className="BodyLargeSemibold"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {pct(lineOee)}
                        </div>
                        <div
                          className="BodyXSmallMedium"
                          style={{
                            color: issue
                              ? "var(--text-warning-default)"
                              : "var(--text-positive-default)",
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                          }}
                        >
                          {issue ? "Attention" : "Healthy"}
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </Card>
      </div>

      <Card elevation="None" padding="spacing.5">
        <div
          className="BodyMediumSemibold"
          style={{ marginBottom: "var(--spacing-03)" }}
        >
          Critical Machines · Live
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "var(--spacing-03)",
          }}
        >
          {criticalMachines.map((m) => (
            <Card
              key={m.id}
              elevation="None"
              padding="spacing.4"
              style={{ border: "var(--fds-border-subtle)" }}
            >
              <div
                className="global-d-flex"
                style={{
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "var(--spacing-02)",
                }}
              >
                <div>
                  <div
                    className="BodyXSmallRegular"
                    style={{ color: "var(--text-gray-tertiary)" }}
                  >
                    {lineById(m.lineId)?.name}
                  </div>
                  <div
                    className="BodySmallSemibold"
                    style={{ lineHeight: 1.3 }}
                  >
                    {m.name}
                  </div>
                </div>
                <StatusPill status={m.status} />
              </div>
              <div
                className="HeadingSmallSemibold"
                style={{
                  marginTop: "var(--spacing-03)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {m.status === "running" ? pct(m.oee) : "—"}
              </div>
              <div
                className="BodyXSmallMedium"
                style={{
                  color: "var(--text-gray-tertiary)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                OEE
              </div>
            </Card>
          ))}
        </div>
      </Card>

      <RoleGrid />
    </>
  );
}

function QuickLink({
  to,
  icon,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link to={to} style={{ textDecoration: "none" }}>
      <Button
        size="Small"
        variant="Secondary"
        color="Neutral"
        leadingIcon={icon}
        label={label}
      />
    </Link>
  );
}

function RoleGrid() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        gap: "var(--spacing-04)",
      }}
    >
      <RoleCard
        to="/production"
        icon={<Activity size={20} />}
        title="Production"
        desc="Live TV dashboards, OEE/APQ analysis, recommendations and up/downstream impact."
      />
      <RoleCard
        to="/quality"
        icon={<ShieldCheck size={20} />}
        title="Quality"
        desc="Live rejection by machine, scrap vs rework, Pareto and root-cause recommendations."
      />
      <RoleCard
        to="/maintenance"
        icon={<Wrench size={20} />}
        title="Maintenance"
        desc="EMS — specific energy consumption per machine and production module."
      />
    </div>
  );
}

function RoleCard({
  to,
  icon,
  title,
  desc,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <Link to={to} style={{ textDecoration: "none", color: "inherit" }}>
      <Card elevation="None" isHoverable padding="spacing.5">
        <div
          className="global-d-flex"
          style={{
            alignItems: "center",
            gap: "var(--spacing-03)",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "var(--global-border-radius-medium)",
              display: "grid",
              placeItems: "center",
              background: "var(--background-brand-secondary)",
              color: "var(--text-brand-default)",
            }}
          >
            {icon}
          </div>
          <div className="BodyLargeSemibold">{title}</div>
        </div>
        <p
          className="BodySmallRegular"
          style={{
            marginTop: "var(--spacing-03)",
            color: "var(--text-gray-secondary)",
          }}
        >
          {desc}
        </p>
      </Card>
    </Link>
  );
}

