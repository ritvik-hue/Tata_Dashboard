import { useState } from "react";
import { Clock } from "lucide-react";
import { Popover } from "@faclon-labs/design-sdk/Popover";
import { Button } from "@faclon-labs/design-sdk/Button";
import { DropdownMenu, ActionListItem } from "@faclon-labs/design-sdk/DropdownMenu";
import { useShift, SHIFTS, SHIFT_ORDER } from "@/lib/shift";

export function ShiftSelector() {
  const { shift, setShift } = useShift();
  const [open, setOpen] = useState(false);
  const cfg = SHIFTS[shift];

  return (
    <Popover
      isOpen={open}
      onOpenChange={setOpen}
      placement="Bottom Start"
      trigger={
        <Button
          variant="Secondary"
          color="Neutral"
          size="Small"
          leadingIcon={<Clock size={14} />}
          label={`${cfg.label} · ${cfg.hours}`}
        />
      }
    >
      <DropdownMenu>
        {SHIFT_ORDER.map((s) => {
          const c = SHIFTS[s];
          return (
            <ActionListItem
              key={s}
              title={c.label}
              description={c.hours}
              isSelected={s === shift}
              selectionType="Single"
              onClick={() => {
                setShift(s);
                setOpen(false);
              }}
            />
          );
        })}
      </DropdownMenu>
    </Popover>
  );
}
