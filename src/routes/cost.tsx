import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/cost")({
  head: () => ({ meta: [{ title: "Cost — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="Cost" />,
});
