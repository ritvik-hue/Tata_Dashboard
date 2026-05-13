import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Calendar, AlertTriangle, XOctagon, GitBranch,
  Activity, ShieldCheck, Wrench, Factory,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { section: "Data Logger" },
  { to: "/planning", label: "Planning", icon: Calendar },
  { to: "/downtime", label: "Downtime", icon: AlertTriangle },
  { to: "/rejection", label: "Rejection", icon: XOctagon },
  { section: "BPR" },
  { to: "/bpr", label: "BPR Timeline", icon: GitBranch },
  { section: "Analysis" },
  { to: "/production", label: "Production", icon: Activity },
  { to: "/quality", label: "Quality", icon: ShieldCheck },
  { to: "/maintenance", label: "Maintenance", icon: Wrench },
] as const;

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-4 h-14 border-b border-sidebar-border">
        <div className="size-8 rounded-md grid place-items-center bg-primary text-primary-foreground glow-primary">
          <Factory className="size-4" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-wide">FMCG MES</div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Operations Console</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-2 text-sm">
        {NAV.map((n, i) =>
          "section" in n ? (
            <div key={i} className="px-3 mt-4 mb-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {n.section}
            </div>
          ) : (
            <Link
              key={n.to}
              to={n.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                pathname === n.to && "bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-primary",
              )}
            >
              <n.icon className="size-4 shrink-0" />
              <span>{n.label}</span>
            </Link>
          ),
        )}
      </nav>
      <div className="p-3 border-t border-sidebar-border text-[11px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Shift A · Live</span>
          <span className="text-status-running pulse-dot" />
        </div>
      </div>
    </aside>
  );
}
