import { ButtonGroup } from "@faclon-labs/design-sdk/ButtonGroup";
import { Button } from "@faclon-labs/design-sdk/Button";
import { PLANTS } from "@/lib/mock-data";

export function PlantSelector({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  label?: string;
}) {
  const items: { id: string | undefined; label: string }[] = [
    { id: undefined, label: "All Plants" },
    ...PLANTS.map((p) => ({ id: p.id, label: p.name })),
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
