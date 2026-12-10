import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { authService } from "@/lib/auth-service";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  const isDynamicImportError =
    error?.message?.includes("Failed to fetch dynamically imported module") ||
    error?.message?.includes("Importing a module script failed") ||
    error?.message?.includes("dynamically imported module");

  useEffect(() => {
    if (isDynamicImportError && typeof window !== "undefined") {
      const key = "tsr_dynamic_import_reload";
      const lastReload = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (now - lastReload > 10000) {
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    }
  }, [isDynamicImportError]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {isDynamicImportError ? "Updating application..." : "This page didn't load"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isDynamicImportError
            ? "A newer version or component bundle was updated. Refreshing your session..."
            : "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (isDynamicImportError && typeof window !== "undefined") {
                window.location.reload();
              } else {
                router.invalidate();
                reset();
              }
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {isDynamicImportError ? "Reload page" : "Try again"}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "author", content: "Influencers.com" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Manrope:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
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

const PUBLIC_PATHS = [
  "/login",
  "/signup",
  "/verify-email",
  "/revoke",
  "/forgot-password",
  "/reset-password",
  "/sso-callback",
];

/** Strict JWT session guard: validates token and /auth/me/ before entering workspace */
function useCreatorGuard(isPublic: boolean) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"checking" | "authed" | "error">("checking");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const verifySession = useCallback(async () => {
    if (isPublic) return;
    if (!authService.isAuthenticated()) {
      authService.clearSession();
      void navigate({ to: "/login", replace: true });
      return;
    }

    setStatus("checking");
    setErrorMessage("");
    try {
      const me = await authService.getMe();
      if (me.role !== "CREATOR" && !me.is_staff) {
        authService.clearSession();
        void navigate({ to: "/login", replace: true });
        return;
      }
      setStatus("authed");
    } catch (err: any) {
      const httpStatus = err?.response?.status;
      if (httpStatus === 401 || httpStatus === 403) {
        authService.clearSession();
        void navigate({ to: "/login", replace: true });
        return;
      }
      setStatus("error");
      setErrorMessage(
        err?.response?.data?.detail ||
          "Unable to verify your creator session with the server. Please retry.",
      );
    }
  }, [isPublic, navigate]);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  return { status, errorMessage, retry: verifySession };
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  const { status, errorMessage, retry } = useCreatorGuard(isPublic);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPreloadError = (e: Event) => {
      e.preventDefault();
      const key = "vite_preload_reload";
      const lastReload = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (now - lastReload > 10000) {
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  if (isPublic) {
    return (
      <QueryClientProvider client={queryClient}>
        <Outlet />
        <Toaster richColors position="top-right" />
      </QueryClientProvider>
    );
  }

  if (status === "error") {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-4">
        <div className="max-w-md rounded-xl border bg-card p-6 text-center shadow-sm space-y-4">
          <h1 className="font-display text-2xl">Session check failed</h1>
          <p className="text-sm text-muted-foreground">{errorMessage}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void retry()}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                void authService.logout().finally(() => {
                  void navigate({ to: "/login", replace: true });
                });
              }}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
            >
              Sign in again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status !== "authed") {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <span
          className="size-8 animate-spin rounded-full border-2 border-coral border-t-transparent"
          aria-label="Authenticating creator..."
        />
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
