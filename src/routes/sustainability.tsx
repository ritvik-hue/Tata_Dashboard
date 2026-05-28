import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/sustainability")({
  head: () => ({ meta: [{ title: "Sustainability — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="Sustainability" />,
});
