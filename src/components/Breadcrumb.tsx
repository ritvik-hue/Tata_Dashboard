import { useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Sun, Moon } from "lucide-react";
import {
  Breadcrumb as FdsBreadcrumb,
  BreadcrumbItem,
} from "@faclon-labs/design-sdk/Breadcrumb";
import { IconButton } from "@faclon-labs/design-sdk/IconButton";
import { plantById, lineById, MACHINES } from "@/lib/mock-data";
import { useTheme } from "@/lib/theme";

const ROUTE_LEVEL: Record<string, number> = {
  "/cxo": 0,
  "/": 1,
  "/production": 1,
  "/quality": 1,
  "/safety": 1,
  "/maintenance": 1,
  "/cost": 1,
  "/sustainability": 1,
  "/planning": 2,
  "/downtime": 2,
  "/rejection": 2,
  "/bpr": 2,
};

const PAGE_TITLE: Record<string, string> = {
  "/": "Plant",
  "/cxo": "CXO Operations",
  "/production": "Production",
  "/quality": "Quality",
  "/safety": "Safety",
  "/maintenance": "Maintenance",
  "/cost": "Cost",
  "/sustainability": "Sustainability",
  "/planning": "Planning",
  "/downtime": "Downtime",
  "/rejection": "Rejection",
  "/bpr": "BPR Timeline",
};

const levelOf = (pathname: string) => ROUTE_LEVEL[pathname] ?? 1;

const NAV_KEY = "nav-history-v3";
type NavEntry = { pathname: string; search: string };

let stackCache: NavEntry[] | null = null;

function loadStack(): NavEntry[] {
  if (stackCache) return stackCache;
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(NAV_KEY);
    stackCache = raw ? (JSON.parse(raw) as NavEntry[]) : [];
  } catch {
    stackCache = [];
  }
  return stackCache!;
}

function saveStack(s: NavEntry[]) {
  stackCache = s;
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(NAV_KEY, JSON.stringify(s));
  } catch {}
}

function buildSearchString(searchObj: Record<string, unknown>): string {
  const p = new URLSearchParams();
  Object.entries(searchObj).forEach(([k, v]) => {
    if (v != null && v !== "") p.set(k, String(v));
  });
  return p.toString();
}

function trackVisit(pathname: string, search: string) {
  const stack = loadStack();
  const top = stack[stack.length - 1];
  if (top && top.pathname === pathname) {
    if (top.search === search) return;
    saveStack([...stack.slice(0, -1), { pathname, search }]);
    return;
  }
  const newLevel = levelOf(pathname);
  const parents = stack.filter((e) => levelOf(e.pathname) < newLevel);
  saveStack([...parents, { pathname, search }]);
}

export function Breadcrumb() {
  const router = useRouter();
  const { location } = useRouterState();
  const pathname = location.pathname;
  const searchObj = location.search as {
    plant?: string;
    line?: string;
    machine?: string;
  };
  const searchStr = buildSearchString(searchObj as Record<string, unknown>);
  const label = PAGE_TITLE[pathname];

  const [, setTick] = useState(0);
  const forceUpdate = () => setTick((t) => t + 1);

  if (label) trackVisit(pathname, searchStr);

  if (!label) return null;
  if (pathname === "/cxo") return null;

  const stack = loadStack();
  const parents = stack.slice(0, -1);

  const plant = searchObj.plant ? plantById(searchObj.plant) : undefined;
  const line = searchObj.line ? lineById(searchObj.line) : undefined;
  const machine = searchObj.machine
    ? MACHINES.find((m) => m.id === searchObj.machine)
    : undefined;
  const hasScope = !!(plant || line || machine);
  const hideCurrentLabel = levelOf(pathname) >= 2 && hasScope;

  const goBack = () => {
    const s = loadStack();
    if (s.length < 2) return;
    const prev = s[s.length - 2];
    saveStack(s.slice(0, -1));
    router.history.push(prev.search ? `${prev.pathname}?${prev.search}` : prev.pathname);
    forceUpdate();
  };

  const goToEntry = (entry: NavEntry) => {
    router.history.push(entry.search ? `${entry.pathname}?${entry.search}` : entry.pathname);
  };

  const goToCurrent = (s: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    Object.entries(s).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    const qs = params.toString();
    router.history.push(qs ? `${pathname}?${qs}` : pathname);
  };

  type CrumbItem = {
    key: string;
    label: string;
    onClick?: () => void;
    active?: boolean;
  };
  const crumbs: CrumbItem[] = [];

  parents.forEach((entry, i) => {
    crumbs.push({
      key: `p-${entry.pathname}-${i}`,
      label: PAGE_TITLE[entry.pathname] ?? entry.pathname,
      onClick: () => goToEntry(entry),
    });
  });

  if (!hideCurrentLabel) {
    crumbs.push({
      key: "current",
      label,
      onClick: hasScope ? () => goToCurrent({}) : undefined,
      active: !hasScope,
    });
  }

  if (plant) {
    crumbs.push({
      key: "plant",
      label: plant.name,
      onClick: () => goToCurrent({ plant: plant.id }),
      active: !line && !machine,
    });
  }
  if (line && !machine) {
    crumbs.push({
      key: "line",
      label: line.name,
      onClick: () => goToCurrent({ plant: line.plantId, line: line.id }),
      active: true,
    });
  }
  if (machine) {
    crumbs.push({
      key: "machine",
      label: machine.name,
      active: true,
    });
  }

  const canBack = parents.length > 0;

  return (
    <div
      className="global-d-flex"
      style={{
        alignItems: "center",
        gap: "var(--spacing-03)",
        padding: "var(--spacing-03) var(--spacing-07)",
        background: "var(--background-surface-moderate)",
        userSelect: "none",
      }}
    >
      <IconButton
        icon={<ArrowLeft size={14} />}
        size="Small"
        emphasis="Subtle"
        isHighlighted
        isDisabled={!canBack}
        onClick={goBack}
        accessibilityLabel="Back"
      />
      <FdsBreadcrumb size="Small">
        {crumbs.map((c, i) => (
          <BreadcrumbItem
            key={c.key}
            value={c.label}
            isCurrentPage={c.active}
            showSeparator={i < crumbs.length - 1}
            onClick={c.onClick}
          />
        ))}
      </FdsBreadcrumb>
      <div style={{ marginLeft: "auto" }}>
        <ThemeToggle />
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <IconButton
      icon={theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
      size="Small"
      emphasis="Subtle"
      isHighlighted
      onClick={toggle}
      accessibilityLabel={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    />
  );
}
