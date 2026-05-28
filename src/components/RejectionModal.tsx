import { useState } from "react";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@faclon-labs/design-sdk/Modal";
import { Button } from "@faclon-labs/design-sdk/Button";
import { TextInput } from "@faclon-labs/design-sdk/TextInput";
import { SelectInput } from "@faclon-labs/design-sdk/SelectInput";
import { DropdownMenu, ActionListItem } from "@faclon-labs/design-sdk/DropdownMenu";
import { Radio, RadioGroup } from "@faclon-labs/design-sdk/Radio";
import { useToast } from "@faclon-labs/design-sdk/Toast";
import { REJECTION_REASONS, type Machine } from "@/lib/mock-data";

export function RejectionModal({
  machine,
  open,
  onClose,
}: {
  machine: Machine | null;
  open: boolean;
  onClose: () => void;
}) {
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState<"scrap" | "rework">("scrap");
  const [reasonOpen, setReasonOpen] = useState(false);
  const toast = useToast();

  const submit = () => {
    const n = Number(qty);
    if (!n || n <= 0) {
      toast.show({ color: "Negative", content: "Enter a valid quantity" });
      return;
    }
    if (!reason) {
      toast.show({ color: "Negative", content: "Select a reason" });
      return;
    }
    toast.show({
      color: "Positive",
      content: `${n} units logged as ${category} (${reason})`,
    });
    setQty("");
    setReason("");
    setCategory("scrap");
    onClose();
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      size="Small"
      hasBodyPadding
      header={
        <ModalHeader
          title="Log Rejection"
          subtitle={machine?.name}
          onClose={onClose}
        />
      }
      footer={
        <ModalFooter
          primaryAction={
            <Button
              label="Log Rejection"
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
          <TextInput
            label="Quantity"
            type="number"
            value={qty}
            onChange={(meta) => setQty(meta.value)}
            placeholder="e.g. 12"
            min={1}
          />
          <SelectInput
            label="Reason"
            placeholder="Select reason"
            value={reason}
            isOpen={reasonOpen}
            onOpenChange={setReasonOpen}
          >
            <DropdownMenu>
              {REJECTION_REASONS.map((r) => (
                <ActionListItem
                  key={r}
                  title={r}
                  isSelected={r === reason}
                  selectionType="Single"
                  onClick={() => {
                    setReason(r);
                    setReasonOpen(false);
                  }}
                />
              ))}
            </DropdownMenu>
          </SelectInput>
          <RadioGroup
            name="rejection-category"
            value={category}
            onChange={(meta) => setCategory(meta.value as "scrap" | "rework")}
            orientation="Horizontal"
          >
            <Radio value="scrap" label="Scrap" />
            <Radio value="rework" label="Rework" />
          </RadioGroup>
        </div>
      </ModalBody>
    </Modal>
  );
}
