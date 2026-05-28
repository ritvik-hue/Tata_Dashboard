import { z } from "zod";
import { EmptyState } from "@faclon-labs/design-sdk/EmptyState";
import { NoDataOneIllustration } from "@faclon-labs/design-sdk/EmptyState/illustrations/NoDataOneIllustration";

export const stubSearchSchema = z
  .object({
    plant: z.string().optional(),
    line: z.string().optional(),
    machine: z.string().optional(),
    tab: z.string().optional(),
  })
  .passthrough();

export function RouteStub({ name }: { name: string }) {
  return (
    <div
      className="global-d-flex"
      style={{
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--spacing-09)",
        minHeight: "60vh",
      }}
    >
      <EmptyState
        size="Large"
        illustration={<NoDataOneIllustration />}
        title={`${name} · Coming soon`}
        description="This page is being migrated to the Faclon design system. Check back shortly."
      />
    </div>
  );
}
