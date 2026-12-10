import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, ShieldAlert, ShieldCheck, AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { creatorApi } from "@/lib/creator-api";

export const Route = createFileRoute("/revoke")({
  head: () => ({
    meta: [
      { title: "Revoke Registration — Influencers.com" },
      { name: "description", content: "Revoke unconfirmed creator registration." },
    ],
  }),
  component: RevokePage,
});

function formatRevokeError(detail: unknown): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0 && typeof detail[0] === "string") {
    return detail[0];
  }
  return "Invalid or expired revocation link.";
}

function RevokePage() {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"confirm" | "loading" | "success" | "error">("confirm");
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const rawToken = searchParams.get("token");
    if (!rawToken) {
      setStatus("error");
      setErrorMessage("No revocation token provided in the link.");
      return;
    }
    setToken(rawToken);
    setStatus("confirm");
  }, []);

  const executeRevocation = async () => {
    if (!token) {
      setStatus("error");
      setErrorMessage("No revocation token provided in the link.");
      return;
    }

    setStatus("loading");
    setErrorMessage("");
    try {
      await creatorApi.revokeRegistration(token);
      setStatus("success");
      toast.info("Registration successfully revoked.");
    } catch (err: any) {
      const msg = formatRevokeError(err.response?.data?.detail);
      setStatus("error");
      setErrorMessage(msg);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-lg">
        {/* Brand Header */}
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-coral text-primary-foreground">
            <Sparkles className="size-4.5" />
          </span>
          <strong className="text-lg">Influencers.com</strong>
        </div>

        {status === "confirm" && (
          <div className="space-y-4 py-4">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="size-7" />
            </span>
            <h2 className="font-display text-2xl font-bold">Cancel pending registration?</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Confirm if you want to revoke this unconfirmed creator account and deactivate the
              pending registration link. If you meant to keep your account, choose Keep Pending
              Account.
            </p>
            <div className="pt-2 flex flex-col gap-2.5">
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                onClick={() => void executeRevocation()}
              >
                Confirm Revocation
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Keep Pending Account</Link>
              </Button>
            </div>
          </div>
        )}

        {status === "loading" && (
          <div className="space-y-4 py-6" role="status">
            <Loader2 className="mx-auto size-10 animate-spin text-coral" />
            <h2 className="font-display text-2xl font-bold">Revoking Registration</h2>
            <p className="text-sm text-muted-foreground">
              Cancelling pending account and protecting your email address...
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4 py-6" role="status">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-teal-soft text-teal">
              <ShieldCheck className="size-7" />
            </span>
            <h2 className="font-display text-2xl font-bold">Registration Revoked</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              The pending account associated with this email has been cancelled and deactivated. No
              further action is required.
            </p>
            <div className="pt-4">
              <Button asChild className="w-full bg-coral text-primary-foreground hover:bg-coral/90">
                <Link to="/login">Return to Sign In</Link>
              </Button>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4 py-4" role="alert">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-7" />
            </span>
            <h2 className="font-display text-2xl font-bold">Revocation Link Invalid</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{errorMessage}</p>
            <div className="pt-4 flex flex-col gap-2.5">
              {token && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => void executeRevocation()}
                >
                  <RefreshCw className="size-4" /> Retry
                </Button>
              )}
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Return to Sign In</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
