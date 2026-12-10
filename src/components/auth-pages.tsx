import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import coverHero from "@/assets/portfolio-backwaters.jpg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authService } from "@/lib/auth-service";
import { creatorApi } from "@/lib/creator-api";
import { getBusinessUrl } from "@/lib/env";

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={coverHero} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-primary-foreground">
          <p className="font-display text-4xl leading-tight">
            Discover influencers anywhere in the world.
          </p>
          <p className="mt-3 text-sm text-primary-foreground/70">
            Your creator workspace for profile, portfolio and partnerships.
          </p>
        </div>
      </div>
      <div className="grid place-items-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-md bg-coral text-primary-foreground">
              <Sparkles className="size-4" />
            </span>
            <strong>Influencers.com</strong>
          </div>
          <h1 className="font-display text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

function extractAuthError(
  err: any,
  genericFallback: string,
): {
  detail: string;
  accountPortal?: string | undefined;
  status?: number | undefined;
} {
  const statusCode: number | undefined = err?.response?.status;
  const data = err?.response?.data;
  const rawDetail = data?.detail;
  const detailText = Array.isArray(rawDetail)
    ? String(rawDetail[0] || "")
    : typeof rawDetail === "string"
      ? rawDetail
      : "";
  const rawPortal = data?.account_portal;
  const accountPortal = Array.isArray(rawPortal)
    ? String(rawPortal[0] || "")
    : typeof rawPortal === "string"
      ? rawPortal
      : undefined;

  if (detailText) {
    return { detail: detailText, accountPortal, status: statusCode };
  }
  if (statusCode === 429) {
    return {
      detail: "Too many attempts. Please wait a minute and try again.",
      status: statusCode,
    };
  }
  if (!err?.response) {
    return {
      detail: "Unable to reach the authentication server. Please check your connection and retry.",
      status: statusCode,
    };
  }
  return { detail: genericFallback, accountPortal, status: statusCode };
}

function getSafeRedirectPath(): string {
  if (typeof window === "undefined") return "/";
  const raw = new URLSearchParams(window.location.search).get("redirect") || "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) {
    return "/";
  }
  return raw;
}

export function LoginPage() {
  const navigate = useNavigate();
  const businessHubUrl = getBusinessUrl();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [portalMismatch, setPortalMismatch] = useState<string | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<{
    mfaToken: string;
    detail: string;
    email: string;
  } | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim();
    const password = String(f.get("password") || "");

    if (!email.includes("@") || !password) {
      toast.error("Please enter both email and password.");
      return;
    }

    setPortalMismatch(null);
    setLoading(true);
    try {
      const result = await authService.login({ email, password });
      if (result.mfaRequired) {
        setMfaChallenge({
          mfaToken: result.mfaToken,
          detail: result.detail,
          email,
        });
        setOtpCode("");
        toast.info(result.detail);
        return;
      }
      toast.success("Welcome back!");
      void navigate({ to: getSafeRedirectPath() as any, replace: true });
    } catch (err: any) {
      const parsed = extractAuthError(err, "Invalid email or password.");
      if (
        parsed.accountPortal === "business" ||
        parsed.detail.toLowerCase().includes("registered as a business account")
      ) {
        setPortalMismatch(parsed.detail);
      }
      toast.error(parsed.detail);
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    const cleanCode = otpCode.trim();
    if (cleanCode.length < 6) {
      toast.error("Please enter the 6-digit verification code sent to your email.");
      return;
    }

    setLoading(true);
    try {
      await authService.verifyMfa(mfaChallenge.mfaToken, cleanCode);
      toast.success("Two-step verification complete. Welcome back!");
      void navigate({ to: getSafeRedirectPath() as any, replace: true });
    } catch (err: any) {
      const parsed = extractAuthError(err, "Invalid or expired verification code.");
      toast.error(parsed.detail);
    } finally {
      setLoading(false);
    }
  };

  if (mfaChallenge) {
    return (
      <Shell
        title="Verify your sign-in"
        sub={`Enter the 6-digit code sent to ${mfaChallenge.email}.`}
      >
        <form className="grid gap-4" onSubmit={handleMfaVerify}>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground flex items-start gap-2">
            <KeyRound className="size-4 shrink-0 text-coral mt-0.5" />
            <span>{mfaChallenge.detail}</span>
          </div>
          <label className="grid gap-2 text-xs font-bold">
            Verification Code
            <Input
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              placeholder="6-digit code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              required
              autoFocus
            />
          </label>
          <Button
            type="submit"
            className="w-full bg-coral font-bold text-primary-foreground hover:bg-coral/90"
            disabled={loading}
          >
            {loading ? "Verifying..." : "Verify & Sign in"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full text-xs"
            disabled={loading}
            onClick={() => {
              setMfaChallenge(null);
              setOtpCode("");
            }}
          >
            <ArrowLeft className="size-3.5" /> Back to password sign in
          </Button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell title="Welcome back" sub="Sign in to your creator workspace.">
      <form className="grid gap-4" onSubmit={handleLogin}>
        {portalMismatch && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs space-y-2.5">
            <div className="flex items-start gap-2 text-foreground">
              <AlertCircle className="size-4 shrink-0 text-amber-600 mt-0.5" />
              <p className="leading-relaxed">{portalMismatch}</p>
            </div>
            <Button size="sm" variant="outline" className="w-full font-bold" asChild>
              <a href={`${businessHubUrl}/login`}>Continue to Business Suite</a>
            </Button>
          </div>
        )}
        <label className="grid gap-2 text-xs font-bold">
          Email
          <Input name="email" type="email" placeholder="you@example.com" required autoFocus />
        </label>
        <div className="grid gap-2 text-xs font-bold">
          <div className="flex items-center justify-between">
            <label htmlFor="creator-login-password">Password</label>
            <Link to="/forgot-password" className="font-semibold text-coral hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="creator-login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              required
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <Button
          type="submit"
          className="w-full bg-coral font-bold text-primary-foreground hover:bg-coral/90"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        New creator?{" "}
        <Link to="/signup" className="font-bold text-foreground underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Brand or business account?{" "}
        <a href={`${businessHubUrl}/login`} className="font-semibold text-coral hover:underline">
          Sign in to Business Suite
        </a>
      </p>
    </Shell>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim();
    const username = String(f.get("username") || "")
      .trim()
      .replace(/^@/, "");

    if (!email.includes("@") || !username) {
      toast.error("Please enter both email and username.");
      return;
    }

    setLoading(true);
    try {
      await creatorApi.registerCreator({
        email,
        username,
      });
      setSent(email);
      toast.success("Account created! Magic login link sent to your email.");
    } catch (err: any) {
      let errorMsg = "Registration failed. Please try again.";
      if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
        errorMsg = "Request timed out. The server took too long to respond. Please try again.";
      } else if (err.response?.data) {
        const data = err.response.data;
        if (typeof data.detail === "string") {
          errorMsg = data.detail;
        } else if (Array.isArray(data.email) && data.email.length > 0) {
          errorMsg = data.email[0];
        } else if (Array.isArray(data.username) && data.username.length > 0) {
          errorMsg = data.username[0];
        } else if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
          errorMsg = data.non_field_errors[0];
        } else if (typeof data === "object") {
          const firstVal = Object.values(data)[0];
          errorMsg = Array.isArray(firstVal)
            ? String(firstVal[0])
            : typeof firstVal === "string"
              ? firstVal
              : "Please check your registration details.";
        }
      } else if (err.message) {
        errorMsg = err.message;
      }
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell
      title={sent ? "Check your inbox" : "Join as a creator"}
      sub={
        sent
          ? `We dispatched a magic login link to ${sent}.`
          : "Enter your email and username to create your creator workspace."
      }
    >
      {sent ? (
        <div className="creator-card space-y-4 p-5 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-teal-soft text-teal">
            <CheckCircle2 className="size-8" />
          </span>
          <p className="text-base font-bold">Magic Link Dispatched</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We sent a welcome email to <strong className="text-foreground">{sent}</strong> with your
            one-click dashboard login button and credentials.
          </p>
          <p className="text-[11px] text-muted-foreground/80">
            Click <strong>Log In to Dashboard</strong> in your email to sign in instantly.
          </p>
          <Button
            className="w-full bg-coral text-primary-foreground hover:bg-coral/90"
            onClick={() => void navigate({ to: "/login" })}
          >
            Back to Sign In
          </Button>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={handleSignup}>
          <label className="grid gap-2 text-xs font-bold">
            Username
            <Input name="username" placeholder="e.g. mayasharma" required autoFocus />
          </label>
          <label className="grid gap-2 text-xs font-bold">
            Email
            <Input name="email" type="email" placeholder="you@example.com" required />
          </label>
          <Button
            type="submit"
            disabled={loading}
            className="mt-2 h-11 bg-coral text-primary-foreground hover:bg-coral/90"
          >
            {loading ? "Creating account..." : "Register & Send Magic Link"}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-bold text-foreground underline">
          Sign in
        </Link>
      </p>
    </Shell>
  );
}

export function ForgotPasswordPage() {
  const businessHubUrl = getBusinessUrl();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await creatorApi.requestPasswordReset(clean);
      setSentTo(clean);
      toast.success(res.detail || "Check your email for a password reset link.");
    } catch (err: any) {
      const parsed = extractAuthError(err, "Unable to process your reset request right now.");
      toast.error(parsed.detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell
      title={sentTo ? "Check your inbox" : "Reset password"}
      sub={
        sentTo
          ? `If an active creator account exists for ${sentTo}, a single-use reset link has been sent.`
          : "Enter your account email and we will send a 15-minute password reset link."
      }
    >
      {sentTo ? (
        <div className="creator-card space-y-4 p-5 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-teal-soft text-teal">
            <CheckCircle2 className="size-8" />
          </span>
          <p className="text-base font-bold">Reset Link Requested</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Open the link sent to <strong className="text-foreground">{sentTo}</strong> within 15
            minutes to choose a new password.
          </p>
          <div className="grid gap-2 pt-1">
            <Button variant="outline" onClick={() => setSentTo(null)}>
              Try another email
            </Button>
            <Button className="bg-coral text-primary-foreground hover:bg-coral/90" asChild>
              <Link to="/login">Back to Sign In</Link>
            </Button>
          </div>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={handleRequest}>
          <label className="grid gap-2 text-xs font-bold">
            Account Email
            <Input
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoFocus
            />
          </label>
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-coral font-bold text-primary-foreground hover:bg-coral/90"
          >
            {loading ? "Sending link..." : "Send Reset Link"}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link
          to="/login"
          className="inline-flex items-center gap-1 font-bold text-foreground hover:underline"
        >
          <ArrowLeft className="size-3.5" /> Back to Sign In
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Looking for Business Suite?{" "}
        <a
          href={`${businessHubUrl}/forgot-password`}
          className="font-semibold text-coral hover:underline"
        >
          Reset Business password
        </a>
      </p>
    </Shell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(true);
  const [tokenError, setTokenError] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const raw =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("token") || ""
        : "";
    setToken(raw);
    if (!raw || raw.length < 16) {
      setTokenError("Invalid or incomplete password reset link.");
      setChecking(false);
      return;
    }

    let active = true;
    void creatorApi
      .verifyPasswordResetToken(raw)
      .then(() => {
        if (active) setChecking(false);
      })
      .catch((err: any) => {
        if (active) {
          setTokenError(
            err.response?.data?.detail || "This password reset link is invalid or has expired.",
          );
          setChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConfirm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await creatorApi.confirmPasswordReset(token, newPassword, confirmPassword);
      authService.clearSession();
      toast.success(res.detail || "Password updated! Please sign in.");
      void navigate({ to: "/login" });
    } catch (err: any) {
      const data = err.response?.data;
      const msg =
        data?.detail ||
        data?.new_password?.[0] ||
        data?.confirm_password?.[0] ||
        "Could not reset password. Choose a stronger password.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Shell
      title="Set new password"
      sub="Choose a strong password (min 8 characters) for your creator account."
    >
      {checking ? (
        <div className="creator-card flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 className="size-7 animate-spin text-coral" />
          <p className="text-xs text-muted-foreground">Verifying reset link...</p>
        </div>
      ) : tokenError ? (
        <div className="creator-card space-y-4 p-6 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="size-6" />
          </span>
          <p className="text-sm font-semibold">{tokenError}</p>
          <div className="grid gap-2">
            <Button className="bg-coral text-primary-foreground hover:bg-coral/90" asChild>
              <Link to="/forgot-password">Request a new reset link</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/login">Back to Sign In</Link>
            </Button>
          </div>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={handleConfirm}>
          <label className="grid gap-2 text-xs font-bold">
            New Password
            <div className="relative">
              <Input
                type={showPass ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                minLength={8}
                required
                autoFocus
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPass ? "Hide password" : "Show password"}
              >
                {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </label>
          <label className="grid gap-2 text-xs font-bold">
            Confirm New Password
            <Input
              type={showPass ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              minLength={8}
              required
            />
          </label>
          <Button
            type="submit"
            disabled={submitting}
            className="w-full bg-coral font-bold text-primary-foreground hover:bg-coral/90"
          >
            {submitting ? "Updating..." : "Update Password"}
          </Button>
        </form>
      )}
    </Shell>
  );
}
