import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/downtime")({
  head: () => ({ meta: [{ title: "Downtime Logger — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="Downtime Logger" />,
});
