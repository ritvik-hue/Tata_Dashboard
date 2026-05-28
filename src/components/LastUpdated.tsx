import { useEffect, useState } from "react";
import { useShift } from "@/lib/shift";

const fmt = (d: Date) =>
  d.getTime() === 0
    ? "—"
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function LastUpdated() {
  const { lastUpdated } = useShift();
  const [, tick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => tick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <span
      className="BodyXSmallRegular"
      style={{ color: "var(--text-gray-tertiary)" }}
    >
      Last updated{" "}
      <span
        className="BodyXSmallSemibold"
        style={{ color: "var(--text-gray-primary)" }}
      >
        {fmt(lastUpdated)}
      </span>
    </span>
  );
}
