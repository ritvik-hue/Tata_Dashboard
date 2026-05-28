import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import type { MachineStatus } from "@/lib/mock-data";

const MAP: Record<MachineStatus, { label: string; color: BadgeColor }> = {
  running: { label: "Running", color: "Positive" },
  idle: { label: "Idle", color: "Neutral" },
  down: { label: "Down", color: "Negative" },
  warning: { label: "Warning", color: "Notice" },
  changeover: { label: "Changeover", color: "Information" },
};

export function StatusPill({
  status,
  className,
}: {
  status: MachineStatus;
  className?: string;
}) {
  const m = MAP[status];
  return (
    <Badge
      color={m.color}
      emphasis="Subtle"
      size="Small"
      label={m.label}
      className={className}
    />
  );
}
