import { createFileRoute } from "@tanstack/react-router";
import { RouteStub, stubSearchSchema } from "@/components/RouteStub";

export const Route = createFileRoute("/bpr")({
  head: () => ({ meta: [{ title: "BPR Timeline — FMCG MES" }] }),
  validateSearch: stubSearchSchema,
  component: () => <RouteStub name="BPR Timeline" />,
});
