import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Briefcase, Building2, ClipboardList, Wrench, Check, ChevronDown } from "lucide-react";
import { usePersona, PERSONAS, PERSONA_ORDER, type Persona } from "@/lib/persona";
import { cn } from "@/lib/utils";

const PERSONA_ICON: Record<Persona, React.ComponentType<{ className?: string }>> = {
  cxo: Briefcase,
  "plant-head": Building2,
  supervisor: ClipboardList,
  operator: Wrench,
};

export function ProfileSwitcher() {
  const { persona, setPersona } = usePersona();
  const navigate = useNavigate();
  const current = PERSONAS[persona];
  const CurrentIcon = PERSONA_ICON[persona];

  const onPick = (p: Persona) => {
    setPersona(p);
    navigate({ to: PERSONAS[p].defaultRoute });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card hover:bg-accent hover:text-accent-foreground transition px-2.5 py-1.5 text-xs"
          title="Switch profile"
        >
          <span className="size-6 rounded-full bg-primary/15 text-primary grid place-items-center shrink-0">
            <CurrentIcon className="size-3.5" />
          </span>
          <div className="text-left leading-tight">
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Viewing as</div>
            <div className="font-medium">{current.label}</div>
          </div>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Switch profile
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {PERSONA_ORDER.map((p) => {
          const cfg = PERSONAS[p];
          const Icon = PERSONA_ICON[p];
          const active = p === persona;
          return (
            <DropdownMenuItem
              key={p}
              onClick={() => onPick(p)}
              className={cn("flex items-start gap-2.5 py-2 cursor-pointer", active && "bg-accent/40")}
            >
              <span className={cn(
                "size-7 rounded-full grid place-items-center shrink-0 mt-0.5",
                active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}>
                <Icon className="size-3.5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">{cfg.label}</div>
                <div className="text-[11px] text-muted-foreground leading-tight">{cfg.description}</div>
              </div>
              {active && <Check className="size-4 text-primary shrink-0 mt-1.5" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
