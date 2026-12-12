import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sso-callback")({
  head: () => ({
    meta: [
      { title: "Signing In — Influencers.com" },
      { name: "description", content: "Verifying your Creator Hub single sign-on session." },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { code?: string | undefined } => ({
    code: typeof search["code"] === "string" ? search["code"] : undefined,
  }),
  component: CreatorSSOCallbackPage,
});

function CreatorSSOCallbackPage() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef(true);

  const exchange = useCallback(async () => {
    if (!code) {
      if (activeRef.current) setError("Missing single-use sign-in code.");
      return;
    }
    setError(null);
    try {
      const { data } = await apiClient.post<{
        access: string;
        refresh: string;
        next_path: string;
        user: {
          id: string;
          email: string;
          role: string;
          display_name: string;
        };
      }>("/auth/sso/exchange/", {
        code,
        target_portal: "creator",
      });
      if (!activeRef.current) return;
      localStorage.setItem("access_token", data.access);
      localStorage.setItem("refresh_token", data.refresh);
      localStorage.removeItem("influencers.creator-session");
      toast.success(`Signed in as ${data.user.display_name || data.user.email}`);
      const safeNext =
        data.next_path && data.next_path.startsWith("/") && !data.next_path.startsWith("//")
          ? data.next_path
          : "/";
      void navigate({ to: safeNext as any, replace: true });
    } catch (err: any) {
      if (!activeRef.current) return;
      const msg =
        err?.response?.data?.detail ||
        "This single-use SSO link has expired or belongs to another portal.";
      setError(msg);
    }
  }, [code, navigate]);

  useEffect(() => {
    activeRef.current = true;
    void exchange();
    return () => {
      activeRef.current = false;
    };
  }, [exchange]);

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-lg">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-coral text-primary-foreground">
            <Sparkles className="size-4.5" />
          </span>
          <strong className="text-lg">Influencers.com</strong>
        </div>

        {error ? (
          <div className="space-y-4" role="alert">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-7" />
            </span>
            <h1 className="font-display text-2xl">SSO Sign-In Expired</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <div className="flex flex-col gap-2">
              {code && (
                <Button type="button" variant="outline" className="w-full" onClick={() => void exchange()}>
                  <RefreshCw className="size-4" /> Retry
                </Button>
              )}
              <Button asChild className="w-full bg-coral text-primary-foreground hover:bg-coral/90">
                <Link to="/login">Sign in Manually</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3" role="status">
            <Loader2 className="mx-auto size-8 animate-spin text-coral" />
            <h1 className="font-display text-2xl">Opening Creator Hub…</h1>
            <p className="text-sm text-muted-foreground">
              Verifying your marketplace session securely.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
