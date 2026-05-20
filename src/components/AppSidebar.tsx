import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Calendar, AlertTriangle, XOctagon, GitBranch,
  Activity, ShieldCheck, Wrench, Factory, Briefcase, Leaf, Shield, IndianRupee,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersona, PERSONAS } from "@/lib/persona";

type NavItem =
  | { section: string }
  | { to: string; label: string; icon: React.ComponentType<{ className?: string }> };

const NAV: NavItem[] = [
  { section: "Executive" },
  { to: "/cxo", label: "CXO Dashboard", icon: Briefcase },
  { section: "Operations" },
  { to: "/", label: "Plant", icon: LayoutDashboard },
  { section: "Analysis" },
  { to: "/production", label: "Production", icon: Activity },
  { to: "/quality", label: "Quality", icon: ShieldCheck },
  { to: "/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/cost", label: "Cost", icon: IndianRupee },
  { to: "/sustainability", label: "Sustainability", icon: Leaf },
  { to: "/safety", label: "Safety", icon: Shield },
  { section: "BPR" },
  { to: "/bpr", label: "BPR Timeline", icon: GitBranch },
  { section: "Data Logger" },
  { to: "/planning", label: "Planning", icon: Calendar },
  { to: "/downtime", label: "Downtime", icon: AlertTriangle },
  { to: "/rejection", label: "Rejection", icon: XOctagon },
];

/** Keep only nav entries the persona can see; drop section headers left empty. */
function filterNav(allowed: ReadonlySet<string>): NavItem[] {
  const out: NavItem[] = [];
  let pendingSection: NavItem | null = null;
  for (const n of NAV) {
    if ("section" in n) {
      pendingSection = n;
    } else if (allowed.has(n.to)) {
      if (pendingSection) { out.push(pendingSection); pendingSection = null; }
      out.push(n);
    }
  }
  return out;
}

export function AppSidebar({ collapsed = false }: { collapsed?: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { persona } = usePersona();
  const navItems = filterNav(PERSONAS[persona].allowed);
  if (collapsed) return null;
  return (
    <aside
      className={cn(
        "hidden md:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground w-60",
      )}
    >
      <div
        className={cn(
          "flex items-center h-14 border-b border-sidebar-border",
          collapsed ? "justify-center px-2" : "gap-2 px-4",
        )}
      >
        <div className="size-8 rounded-md grid place-items-center bg-primary text-primary-foreground glow-primary shrink-0">
          <Factory className="size-4" />
        </div>
        {!collapsed && (
          <div className="leading-tight overflow-hidden">
            <div className="text-sm font-semibold tracking-wide truncate">FMCG MES</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground truncate">Operations Console</div>
          </div>
        )}
      </div>

      <nav className={cn("flex-1 overflow-y-auto overflow-x-hidden p-2 text-sm", collapsed && "px-1")}>
        {navItems.map((n, i) =>
          "section" in n ? (
            collapsed ? (
              <div key={i} className="my-2 h-px bg-sidebar-border/60 mx-2" aria-hidden="true" />
            ) : (
              <div key={i} className="px-3 mt-4 mb-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {n.section}
              </div>
            )
          ) : (
            <Link
              key={n.to}
              to={n.to}
              title={collapsed ? n.label : undefined}
              className={cn(
                "flex items-center rounded-md transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed ? "justify-center p-2" : "gap-3 px-3 py-2",
                pathname === n.to && "bg-sidebar-accent text-sidebar-accent-foreground",
                pathname === n.to && !collapsed && "border-l-2 border-primary",
              )}
            >
              <n.icon className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">{n.label}</span>}
            </Link>
          ),
        )}
      </nav>

    </aside>
  );
}
