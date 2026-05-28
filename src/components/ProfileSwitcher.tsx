import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Briefcase, Building2, ClipboardList, Wrench } from "lucide-react";
import { Popover } from "@faclon-labs/design-sdk/Popover";
import { Button } from "@faclon-labs/design-sdk/Button";
import { DropdownMenu, ActionListItem } from "@faclon-labs/design-sdk/DropdownMenu";
import { usePersona, PERSONAS, PERSONA_ORDER, type Persona } from "@/lib/persona";

const PERSONA_ICON: Record<Persona, React.ComponentType<{ size?: number }>> = {
  cxo: Briefcase,
  "plant-head": Building2,
  supervisor: ClipboardList,
  operator: Wrench,
};

export function ProfileSwitcher() {
  const { persona, setPersona } = usePersona();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const current = PERSONAS[persona];
  const CurrentIcon = PERSONA_ICON[persona];

  const onPick = (p: Persona) => {
    setPersona(p);
    setOpen(false);
    navigate({ to: PERSONAS[p].defaultRoute });
  };

  return (
    <Popover
      isOpen={open}
      onOpenChange={setOpen}
      placement="Bottom End"
      trigger={
        <Button
          variant="Secondary"
          color="Neutral"
          size="Small"
          leadingIcon={<CurrentIcon size={14} />}
          label={current.label}
        />
      }
    >
      <DropdownMenu>
        {PERSONA_ORDER.map((p) => {
          const cfg = PERSONAS[p];
          const Icon = PERSONA_ICON[p];
          return (
            <ActionListItem
              key={p}
              title={cfg.label}
              description={cfg.description}
              leadingIcon={<Icon size={14} />}
              isSelected={p === persona}
              selectionType="Single"
              onClick={() => onPick(p)}
            />
          );
        })}
      </DropdownMenu>
    </Popover>
  );
}
