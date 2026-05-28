import { useState } from "react";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@faclon-labs/design-sdk/Modal";
import { Button } from "@faclon-labs/design-sdk/Button";
import { TextArea } from "@faclon-labs/design-sdk/TextArea";
import { SelectInput } from "@faclon-labs/design-sdk/SelectInput";
import { DropdownMenu, ActionListItem } from "@faclon-labs/design-sdk/DropdownMenu";
import { useToast } from "@faclon-labs/design-sdk/Toast";
import {
  DOWNTIME_REASONS,
  type DowntimeEvent,
  machineById,
} from "@/lib/mock-data";

export function DowntimeReasonModal({
  event,
  open,
  onClose,
}: {
  event: DowntimeEvent | null;
  open: boolean;
  onClose: () => void;
}) {
  const [code, setCode] = useState<string>("");
  const [note, setNote] = useState("");
  const [openDropdown, setOpenDropdown] = useState(false);
  const toast = useToast();
  const m = event ? machineById(event.machineId) : null;
  const chosen = DOWNTIME_REASONS.find((r) => r.code === code);

  const submit = () => {
    if (!code) {
      toast.show({
        color: "Negative",
        content: "Select a reason code",
      });
      return;
    }
    toast.show({
      color: "Positive",
      content: `Downtime reason logged for ${m?.name}`,
    });
    setCode("");
    setNote("");
    onClose();
  };

  const subtitle = event
    ? `${m?.name} · started ${new Date(event.startTime).toLocaleTimeString()} · ${event.duration} min and counting`
    : "";

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      size="Small"
      hasBodyPadding
      header={
        <ModalHeader
          title="Log Downtime Reason"
          subtitle={subtitle}
          onClose={onClose}
        />
      }
      footer={
        <ModalFooter
          primaryAction={
            <Button
              label="Log Reason"
              variant="Primary"
              color="Primary"
              onClick={submit}
            />
          }
          secondaryAction={
            <Button
              label="Cancel"
              variant="Secondary"
              color="Neutral"
              onClick={onClose}
            />
          }
        />
      }
    >
      <ModalBody>
        <div
          className="global-d-flex global-flex-col"
          style={{ gap: "var(--spacing-04)" }}
        >
          <SelectInput
            label="Reason code"
            placeholder="Select reason"
            value={chosen ? `${chosen.code} — ${chosen.label}` : ""}
            isOpen={openDropdown}
            onOpenChange={setOpenDropdown}
          >
            <DropdownMenu>
              {DOWNTIME_REASONS.map((r) => (
                <ActionListItem
                  key={r.code}
                  title={r.label}
                  description={r.code}
                  isSelected={r.code === code}
                  selectionType="Single"
                  onClick={() => {
                    setCode(r.code);
                    setOpenDropdown(false);
                  }}
                />
              ))}
            </DropdownMenu>
          </SelectInput>
          <TextArea
            label="Notes (optional)"
            value={note}
            onChange={(meta) => setNote(meta.value)}
            placeholder="Root cause, action taken…"
          />
        </div>
      </ModalBody>
    </Modal>
  );
}
