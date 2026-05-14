import { PLANTS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export function PlantSelector({
  value,
  onChange,
  label = "View",
}: {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  label?: string;
}) {
  const items: { id: string | undefined; label: string }[] = [
    { id: undefined, label: "All Plants" },
    ...PLANTS.map((p) => ({ id: p.id, label: p.name })),
  ];
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {label && (
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mr-1">{label}</span>
      )}
      <div className="inline-flex rounded-md border border-border bg-card p-1 flex-wrap">
        {items.map((it) => {
          const active = (it.id ?? "") === (value ?? "");
          return (
            <button
              key={it.label}
              onClick={() => onChange(it.id)}
              className={cn(
                "px-3 py-1.5 rounded text-xs font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent",
              )}
            >
              {it.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
