import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Loader2, CheckCircle2, AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { creatorApi } from "@/lib/creator-api";

export const Route = createFileRoute("/verify-email")({
  head: () => ({
    meta: [
      { title: "Verifying Session — Influencers.com" },
      { name: "description", content: "Authenticating your creator session." },
    ],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const redirectTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const executeVerification = useCallback(async () => {
    const searchParams = new URLSearchParams(window.location.search);
    const token = searchParams.get("token");

    if (!token) {
      if (mountedRef.current) {
        setStatus("error");
        setErrorMessage(
          "No verification token found in URL. Please use the link provided in your email.",
        );
      }
      return;
    }

    setStatus("loading");
    setErrorMessage("");
    try {
      const res = await creatorApi.verifyEmail(token);

      if (!mountedRef.current) return;

      if (!res.access || !res.refresh) {
        setStatus("error");
        setErrorMessage("Verification succeeded, but no session tokens were returned.");
        return;
      }

      localStorage.setItem("access_token", res.access);
      localStorage.setItem("refresh_token", res.refresh);
      localStorage.removeItem("influencers.creator-session");

      setStatus("success");
      toast.success("Email verified! Welcome to your dashboard.");

      redirectTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) {
          void navigate({ to: "/", replace: true });
        }
      }, 1200);
    } catch (err: any) {
      if (!mountedRef.current) return;
      const detail = err.response?.data?.detail;
      const msg =
        typeof detail === "object"
          ? "Invalid or expired verification token."
          : detail || "Invalid or expired verification token.";
      setStatus("error");
      setErrorMessage(msg);
      toast.error(msg);
    }
  }, [navigate]);

  useEffect(() => {
    mountedRef.current = true;
    void executeVerification();

    return () => {
      mountedRef.current = false;
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, [executeVerification]);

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

        {status === "loading" && (
          <div className="space-y-4 py-6" role="status">
            <Loader2 className="mx-auto size-10 animate-spin text-coral" />
            <h2 className="font-display text-2xl font-bold">Verifying your magic link</h2>
            <p className="text-sm text-muted-foreground">
              Authenticating credentials and preparing your creator dashboard...
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4 py-6" role="status">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-teal-soft text-teal">
              <CheckCircle2 className="size-7" />
            </span>
            <h2 className="font-display text-2xl font-bold">Welcome aboard!</h2>
            <p className="text-sm text-muted-foreground">
              Your email was verified successfully. Redirecting straight to your dashboard...
            </p>
            <Button asChild className="w-full bg-coral text-primary-foreground hover:bg-coral/90">
              <Link to="/" replace>
                Continue to Dashboard
              </Link>
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4 py-4" role="alert">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-7" />
            </span>
            <h2 className="font-display text-2xl font-bold">Verification Failed</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{errorMessage}</p>
            <div className="pt-4 flex flex-col gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => void executeVerification()}
              >
                <RefreshCw className="size-4" /> Retry
              </Button>
              <Button asChild className="w-full bg-coral text-primary-foreground hover:bg-coral/90">
                <Link to="/signup">Register Again</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Sign in with Password</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
