import { useRouter, useRouterState } from "@tanstack/react-router";
import { Fragment } from "react";
import {
  LayoutDashboard,
  Calendar,
  AlertTriangle,
  XOctagon,
  GitBranch,
  Activity,
  ShieldCheck,
  Wrench,
  Factory,
  Briefcase,
  Leaf,
  Shield,
  IndianRupee,
} from "lucide-react";
import {
  SideNavBar,
  SideNavBarHeader,
  SideNavBarContent,
  SideNavBarGroup,
  SideNavBarGroupLabel,
  SideNavBarMenu,
  SideNavBarMenuItem,
  SideNavBarMenuButton,
} from "@faclon-labs/design-sdk/SideNavBar";
import { Avatar } from "@faclon-labs/design-sdk/Avatar";

import { usePersona, PERSONAS } from "@/lib/persona";

type NavItem =
  | { section: string }
  | { to: string; label: string; icon: React.ComponentType<{ size?: number }> };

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

type Group = { section: string; items: Extract<NavItem, { to: string }>[] };

function groupNav(allowed: ReadonlySet<string>): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  for (const n of NAV) {
    if ("section" in n) {
      current = { section: n.section, items: [] };
      groups.push(current);
    } else if (allowed.has(n.to) && current) {
      current.items.push(n);
    }
  }
  return groups.filter((g) => g.items.length > 0);
}

export function AppSidebar() {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { persona } = usePersona();
  const groups = groupNav(PERSONAS[persona].allowed);

  return (
    <SideNavBar collapsible="icon">
      <SideNavBarHeader
        brand={<Avatar size="Small" variant="Square" color="Primary" icon={Factory} />}
        title="FMCG MES"
        subtitle="Operations Console"
      />
      <SideNavBarContent>
        {groups.map((g) => (
          <Fragment key={g.section}>
            <SideNavBarGroup>
              <SideNavBarGroupLabel>{g.section}</SideNavBarGroupLabel>
              <SideNavBarMenu>
                {g.items.map((n) => {
                  const Icon = n.icon;
                  return (
                    <SideNavBarMenuItem key={n.to}>
                      <SideNavBarMenuButton
                        icon={<Icon size={16} />}
                        label={n.label}
                        isActive={pathname === n.to}
                        onClick={() => router.navigate({ to: n.to })}
                      />
                    </SideNavBarMenuItem>
                  );
                })}
              </SideNavBarMenu>
            </SideNavBarGroup>
          </Fragment>
        ))}
      </SideNavBarContent>
    </SideNavBar>
  );
}
