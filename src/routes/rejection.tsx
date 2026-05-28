import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/rejection")({
  head: () => ({ meta: [{ title: "Rejection Logger — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="Rejection Logger" />,
});
