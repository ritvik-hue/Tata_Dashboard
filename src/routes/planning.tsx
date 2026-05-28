import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/planning")({
  head: () => ({ meta: [{ title: "Production Planning — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="Production Planning" />,
});
