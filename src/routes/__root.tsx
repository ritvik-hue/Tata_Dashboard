import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { SideNavBarProvider } from "@faclon-labs/design-sdk/SideNavBar";
import { ToastContainer } from "@faclon-labs/design-sdk/Toast";
import { Button } from "@faclon-labs/design-sdk/Button";
import { EmptyState } from "@faclon-labs/design-sdk/EmptyState";
import { NoDataOneIllustration } from "@faclon-labs/design-sdk/EmptyState/illustrations/NoDataOneIllustration";

import { ThemeProvider, useTheme } from "@/lib/theme";
import { PersonaProvider } from "@/lib/persona";
import { ShiftProvider } from "@/lib/shift";
import { AppSidebar } from "@/components/AppSidebar";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PersonaLandingRedirect } from "@/components/PersonaLandingRedirect";

function NotFoundComponent() {
  return (
    <div
      className="global-d-flex"
      style={{
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--spacing-07)",
        background: "var(--background-surface-moderate)",
      }}
    >
      <EmptyState
        size="Large"
        illustration={<NoDataOneIllustration />}
        title="Page not found"
        description="The page you're looking for doesn't exist."
        primaryAction={
          <Link to="/">
            <Button label="Go home" variant="Primary" color="Primary" />
          </Link>
        }
      />
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div
      className="global-d-flex"
      style={{
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--spacing-07)",
        background: "var(--background-surface-moderate)",
      }}
    >
      <EmptyState
        size="Large"
        illustration={<NoDataOneIllustration />}
        title="This page didn't load"
        description={error.message}
        primaryAction={
          <Button
            label="Try again"
            variant="Primary"
            color="Primary"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          />
        }
        secondaryAction={
          <Link to="/">
            <Button label="Home" variant="Secondary" color="Neutral" />
          </Link>
        }
      />
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "FMCG MES — Operations Console" },
      {
        name: "description",
        content:
          "Manufacturing Execution System for FMCG: BPR, OEE, downtime, rejection and live shop-floor visibility.",
      },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PersonaProvider>
          <ShiftProvider>
            <Shell />
          </ShiftProvider>
        </PersonaProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function Shell() {
  const { theme } = useTheme();
  return (
    <SideNavBarProvider
      theme={theme === "dark" ? "Dark" : "Light"}
      defaultOpen={false}
      persistInCookie={false}
    >
      <ToastContainer position="top-right">
        <PersonaLandingRedirect />
        <div
          className="global-d-flex"
          style={{
            height: "100%",
            width: "100%",
            overflow: "hidden",
            background: "var(--background-surface-moderate)",
            color: "var(--text-gray-primary)",
          }}
        >
          <AppSidebar />
          <div
            className="global-d-flex global-flex-col"
            style={{
              flex: "1 1 0",
              minWidth: 0,
              minHeight: 0,
              width: "100%",
            }}
          >
            <Breadcrumb />
            <main
              style={{
                flex: "1 1 0",
                minWidth: 0,
                minHeight: 0,
                width: "100%",
                overflowY: "auto",
              }}
            >
              <Outlet />
            </main>
          </div>
        </div>
      </ToastContainer>
    </SideNavBarProvider>
  );
}

