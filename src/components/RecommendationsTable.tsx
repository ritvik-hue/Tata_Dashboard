import { useMemo, useState, type ReactNode } from "react";
import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import { Button } from "@faclon-labs/design-sdk/Button";
import {
  Table,
  TableHeader,
  TableHeaderRow,
  TableHeaderCell,
  TableBody,
  TableRow,
  TableCell,
  TableEmptyState,
} from "@faclon-labs/design-sdk/Table";
import { plantById } from "@/lib/mock-data";

export interface RecRowBase {
  id: string;
  plantId: string;
  type: string;
  priority?: "urgent" | "high" | "med" | "low";
}

export interface RecColumn<T extends RecRowBase> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  noWrap?: boolean;
  minWidthClass?: string;
}

const PRIORITY_BADGE: Record<NonNullable<RecRowBase["priority"]>, BadgeColor> = {
  urgent: "Negative",
  high: "Negative",
  med: "Notice",
  low: "Positive",
};

const PRIORITY_ORDER: NonNullable<RecRowBase["priority"]>[] = [
  "urgent",
  "high",
  "med",
  "low",
];

export function IdCell({ row }: { row: RecRowBase }) {
  return (
    <div
      className="global-d-flex"
      style={{ alignItems: "center", gap: "var(--spacing-02)" }}
    >
      <span
        className="BodyXSmallRegular"
        style={{ fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}
      >
        {row.id}
      </span>
      {row.priority && (
        <Badge
          color={PRIORITY_BADGE[row.priority]}
          emphasis="Subtle"
          size="Small"
          label={row.priority}
        />
      )}
    </div>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
      }}
    >
      {items.map((it, i) => (
        <li
          key={i}
          className="global-d-flex"
          style={{
            gap: "var(--spacing-02)",
            marginBottom: i === items.length - 1 ? 0 : "var(--spacing-01)",
            lineHeight: 1.4,
          }}
        >
          <span style={{ color: "var(--text-gray-tertiary)" }}>•</span>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

export function RecommendationsTable<T extends RecRowBase>({
  title,
  rows,
  plantId,
  columns,
  categoryLabel = "Category",
  hideFilters = false,
}: {
  title: string;
  rows: T[];
  plantId?: string;
  columns: RecColumn<T>[];
  categoryLabel?: string;
  hideFilters?: boolean;
}) {
  const scoped = useMemo(
    () => (plantId ? rows.filter((r) => r.plantId === plantId) : rows),
    [rows, plantId],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    scoped.forEach((r) => set.add(r.type));
    return Array.from(set).sort();
  }, [scoped]);

  const prioritiesPresent = useMemo(() => {
    const set = new Set<NonNullable<RecRowBase["priority"]>>();
    scoped.forEach((r) => {
      if (r.priority) set.add(r.priority);
    });
    return PRIORITY_ORDER.filter((p) => set.has(p));
  }, [scoped]);

  const [category, setCategory] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");

  const filtered = useMemo(
    () =>
      scoped.filter(
        (r) =>
          (category === "all" || r.type === category) &&
          (priority === "all" || r.priority === priority),
      ),
    [scoped, category, priority],
  );

  const showPlantColumn = !plantId;

  return (
    <Table
      data={{ nodes: filtered as unknown as Array<T & { [k: string]: unknown }> }}
      toolbar={
        <div
          className="global-d-flex global-flex-col"
          style={{
            padding: "var(--spacing-03) var(--spacing-04)",
            gap: "var(--spacing-03)",
            width: "100%",
          }}
        >
          <div
            className="global-d-flex"
            style={{
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--spacing-03)",
              flexWrap: "wrap",
            }}
          >
            <span className="BodyMediumSemibold">{title}</span>
            <span
              className="BodyXSmallRegular"
              style={{
                color: "var(--text-gray-tertiary)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              {filtered.length} of {scoped.length} items
            </span>
          </div>
          {!hideFilters && (
            <div
              className="global-d-flex global-flex-col"
              style={{ gap: "var(--spacing-02)" }}
            >
              <FilterRow
                label={categoryLabel}
                active={category}
                onChange={setCategory}
                items={categories}
              />
              {prioritiesPresent.length > 0 && (
                <FilterRow
                  label="Priority"
                  active={priority}
                  onChange={setPriority}
                  items={prioritiesPresent}
                />
              )}
            </div>
          )}
        </div>
      }
    >
      {(items) => (
        <>
          <TableHeader>
            <TableHeaderRow>
              {columns.map((col) => (
                <TableHeaderCell key={col.key}>{col.header}</TableHeaderCell>
              ))}
              {showPlantColumn && <TableHeaderCell>Plant</TableHeaderCell>}
            </TableHeaderRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow item={{ id: "empty" }}>
                <TableCell>
                  <TableEmptyState title="No recommendations match the current filters." />
                </TableCell>
              </TableRow>
            ) : (
              (items as unknown as T[]).map((r) => (
                <TableRow key={r.id} item={r}>
                  {columns.map((col) => (
                    <TableCell key={col.key}>{col.cell(r)}</TableCell>
                  ))}
                  {showPlantColumn && (
                    <TableCell>
                      {plantById(r.plantId)?.name.replace(" Plant", "") ??
                        r.plantId}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </>
      )}
    </Table>
  );
}

function FilterRow({
  label,
  active,
  onChange,
  items,
}: {
  label: string;
  active: string;
  onChange: (v: string) => void;
  items: string[];
}) {
  return (
    <div
      className="global-d-flex"
      style={{
        alignItems: "center",
        gap: "var(--spacing-02)",
        flexWrap: "wrap",
      }}
    >
      <span
        className="BodyXSmallMedium"
        style={{
          color: "var(--text-gray-tertiary)",
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          width: 80,
        }}
      >
        {label}
      </span>
      <Button
        label="All"
        size="XSmall"
        variant={active === "all" ? "Primary" : "Secondary"}
        color={active === "all" ? "Primary" : "Neutral"}
        onClick={() => onChange("all")}
      />
      {items.map((it) => (
        <Button
          key={it}
          label={it}
          size="XSmall"
          variant={active === it ? "Primary" : "Secondary"}
          color={active === it ? "Primary" : "Neutral"}
          onClick={() => onChange(it)}
        />
      ))}
    </div>
  );
}
