import { useEffect, useState } from "react";
import { Spinner } from "@faclon-labs/design-sdk/Spinner";

export function useInitialLoad(delay = 500) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return loading;
}

export function PageSkeleton() {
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
      <Spinner
        size="XLarge"
        color="Brand"
        label="Loading…"
        labelPosition="Bottom"
      />
    </div>
  );
}
