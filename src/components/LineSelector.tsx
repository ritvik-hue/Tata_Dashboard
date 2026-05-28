import { ButtonGroup } from "@faclon-labs/design-sdk/ButtonGroup";
import { Button } from "@faclon-labs/design-sdk/Button";
import { LINES } from "@/lib/mock-data";

export function LineSelector({
  plantId,
  value,
  onChange,
}: {
  plantId: string;
  value: string | undefined;
  onChange: (lineId: string | undefined) => void;
  label?: string;
}) {
  const lines = LINES.filter((l) => l.plantId === plantId);
  if (lines.length === 0) return null;

  const items: { id: string | undefined; label: string }[] = [
    { id: undefined, label: "All Lines" },
    ...lines.map((l) => ({ id: l.id, label: l.name })),
  ];

  return (
    <ButtonGroup size="Small" variant="Secondary" color="Neutral">
      {items.map((it) => {
        const active = (it.id ?? "") === (value ?? "");
        return (
          <Button
            key={it.label}
            label={it.label}
            variant={active ? "Primary" : "Secondary"}
            color={active ? "Primary" : "Neutral"}
            size="Small"
            onClick={() => onChange(it.id)}
          />
        );
      })}
    </ButtonGroup>
  );
}
