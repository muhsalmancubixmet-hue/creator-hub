import { useState } from "react";
import { AlertCircle, Check, Loader2, RefreshCw, ShieldCheck, UserRound, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge, PageTop } from "@/components/workspace-shared";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/platform-config";
import { useCurrentCreator } from "@/lib/creator-profile-context";
import { useCreatorSubscription } from "@/lib/creator-subscription";
import type { BillingPlanDto } from "@/lib/creator-api";

function formatPlanPrice(plan: BillingPlanDto): string {
  const amount = Math.round(plan.price_cents / 100);
  return formatMoney({ amount, currency: plan.currency || "INR" });
}

function formatInterval(interval: string): string {
  const upper = (interval || "").toUpperCase();
  if (upper === "YEARLY") return "/ year";
  if (upper === "MONTHLY") return "/ month";
  return "";
}

export default function SubscriptionSection() {
  const { profile } = useCurrentCreator();
  const {
    plans,
    subscription,
    activePlan,
    isPro,
    loading,
    error,
    aiCredits,
    cancelAtPeriodEnd,
    currentPeriodEnd,
    refresh,
    startCheckout,
    cancelRenewal,
    resumeRenewal,
  } = useCreatorSubscription();

  const [checkingOutPlanId, setCheckingOutPlanId] = useState<string | null>(null);
  const [updatingRenewal, setUpdatingRenewal] = useState(false);

  const paidPlans = plans.filter((p) => p.price_cents > 0);
  const defaultProPlan = paidPlans[0] || null;

  const handleUpgrade = async (plan: BillingPlanDto) => {
    setCheckingOutPlanId(plan.id);
    try {
      const result = await startCheckout({
        planId: plan.id,
        prefill: {
          ...(profile.name ? { name: profile.name } : {}),
          ...(profile.email ? { email: profile.email } : {}),
        },
      });
      if (result.status === "success") {
        toast.success(result.message);
      } else if (result.status === "unavailable") {
        toast.error(result.message);
      } else {
        toast.info(result.message);
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.message ||
          "Unable to initiate checkout right now. Please try again.",
      );
    } finally {
      setCheckingOutPlanId(null);
    }
  };

  const handleCancelRenewal = async () => {
    setUpdatingRenewal(true);
    try {
      await cancelRenewal();
      toast.info(
        "Auto-renewal cancelled. Your Pro privileges remain active until the end of the current period.",
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Unable to cancel subscription renewal.");
    } finally {
      setUpdatingRenewal(false);
    }
  };

  const handleResumeRenewal = async () => {
    setUpdatingRenewal(true);
    try {
      await resumeRenewal();
      toast.success("Auto-renewal resumed.");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Unable to resume subscription renewal.");
    } finally {
      setUpdatingRenewal(false);
    }
  };

  const formattedPeriodEnd = currentPeriodEnd
    ? new Date(currentPeriodEnd).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="space-y-6">
      <PageTop
        title="Subscription & Plans"
        subtitle="Manage your creator privileges, monetization tools, and Google Gemini AI suite."
        badge={
          isPro ? (
            <Badge tone="teal" className="gap-1 font-bold">
              <ShieldCheck className="size-3" /> PRO CREATOR ACTIVE
            </Badge>
          ) : (
            <Badge tone="coral" className="gap-1 font-bold">
              FREE CREATOR
            </Badge>
          )
        }
      />

      {error && (
        <div className="creator-card border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-destructive font-semibold">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      )}

      {/* Active Tier Highlight Banner */}
      {loading && plans.length === 0 ? (
        <Skeleton className="h-24 rounded-2xl" />
      ) : (
        <div
          className={cn(
            "creator-card p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4",
            isPro ? "border-teal/40 bg-teal-soft/40" : "",
          )}
        >
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
              {isPro ? <Zap className="size-5" /> : <UserRound className="size-5" />}
            </span>
            <div>
              <h3 className="font-display text-lg font-extrabold text-foreground">
                Current Plan:{" "}
                {isPro && activePlan
                  ? `${activePlan.name} (${formatPlanPrice(activePlan)}${formatInterval(activePlan.interval)})`
                  : isPro
                    ? subscription?.plan_name || "Pro Creator"
                    : "Free Creator"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isPro
                  ? cancelAtPeriodEnd && formattedPeriodEnd
                    ? `Auto-renewal is off. Access continues until ${formattedPeriodEnd}.`
                    : formattedPeriodEnd
                      ? `Unlimited Google Gemini AI and Pro privileges active · Renews ${formattedPeriodEnd}.`
                      : "Unlimited Google Gemini AI, verified badge, and priority brand discovery are active."
                  : aiCredits !== null
                    ? `${aiCredits} daily free AI requests remaining today.`
                    : "Free AI trial active (up to 10 requests/day). Upgrade for unlimited Gemini AI."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end md:self-center">
            {isPro ? (
              cancelAtPeriodEnd ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold"
                  disabled={updatingRenewal}
                  onClick={() => void handleResumeRenewal()}
                >
                  {updatingRenewal ? "Updating..." : "Resume Auto-Renewal"}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold"
                  disabled={updatingRenewal}
                  onClick={() => void handleCancelRenewal()}
                >
                  {updatingRenewal ? "Cancelling..." : "Cancel Renewal"}
                </Button>
              )
            ) : defaultProPlan ? (
              <Button
                size="sm"
                className="gap-1.5 font-bold text-xs bg-coral text-primary-foreground hover:bg-coral/90"
                disabled={checkingOutPlanId === defaultProPlan.id}
                onClick={() => void handleUpgrade(defaultProPlan)}
              >
                {checkingOutPlanId === defaultProPlan.id ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Zap className="size-3.5 fill-current" />
                )}
                {checkingOutPlanId === defaultProPlan.id
                  ? "Opening Checkout..."
                  : `Upgrade to ${defaultProPlan.name} (${formatPlanPrice(defaultProPlan)}${formatInterval(defaultProPlan.interval)})`}
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {/* Plans Grid */}
      {loading && plans.length === 0 ? (
        <div className="grid gap-6 md:grid-cols-2 max-w-4xl">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : plans.length === 0 ? (
        <div className="creator-card p-8 text-center text-sm text-muted-foreground max-w-2xl">
          No subscription plans are currently available from the billing server.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 max-w-4xl">
          {plans.map((plan) => {
            const isFreePlan = plan.price_cents <= 0;
            const isCurrent = isFreePlan
              ? !isPro
              : Boolean(subscription?.plan === plan.id && isPro);
            const isBusy = checkingOutPlanId === plan.id;

            return (
              <div
                key={plan.id}
                className={cn(
                  "creator-card creator-card-hover flex flex-col p-6 relative",
                  isFreePlan
                    ? isCurrent && "ring-2 ring-primary/35"
                    : isCurrent
                      ? "border-teal ring-2 ring-teal/50"
                      : "border-coral/50 ring-2 ring-coral/40",
                )}
              >
                {!isFreePlan && (
                  <div className="absolute -top-3 right-6">
                    <span className="rounded-full bg-coral px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground shadow-xs">
                      Recommended for Monetization
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between">
                  <div>
                    <p
                      className={cn(
                        "text-xs font-bold uppercase tracking-wider",
                        isFreePlan ? "text-muted-foreground" : "text-coral",
                      )}
                    >
                      {isFreePlan ? "Free Tier" : "Professional Tier"}
                    </p>
                    <h4 className="font-display text-2xl font-black mt-1 flex items-center gap-1.5">
                      {plan.name}
                      {!isFreePlan && <Zap className="size-5 fill-coral text-coral" />}
                    </h4>
                  </div>
                  {isCurrent && (
                    <Badge tone="teal" className="text-[10px] font-bold">
                      ACTIVE
                    </Badge>
                  )}
                </div>

                <div className="my-5">
                  <span className="font-display text-3xl font-black text-foreground">
                    {formatPlanPrice(plan)}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    {isFreePlan ? "/ month forever" : formatInterval(plan.interval)}
                  </span>
                </div>

                <ul className="flex-1 space-y-2.5 text-xs">
                  {(plan.features_list || []).map((feat) => (
                    <li
                      key={feat}
                      className={cn("flex items-center gap-2", !isFreePlan && "font-medium")}
                    >
                      <Check
                        className={cn("size-4 shrink-0", isFreePlan ? "text-teal" : "text-coral")}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 pt-4 border-t">
                  {isCurrent ? (
                    <Button
                      disabled
                      variant={isFreePlan ? "outline" : "secondary"}
                      className={cn("w-full text-xs font-bold", !isFreePlan && "text-teal")}
                    >
                      {isFreePlan ? "Current Plan" : "✓ Plan Active"}
                    </Button>
                  ) : isFreePlan ? (
                    cancelAtPeriodEnd ? (
                      <Button disabled variant="outline" className="w-full text-xs font-bold">
                        Scheduled at Period End
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        className="w-full text-xs font-bold"
                        disabled={updatingRenewal}
                        onClick={() => void handleCancelRenewal()}
                      >
                        {updatingRenewal ? "Updating..." : "Cancel Renewal at Period End"}
                      </Button>
                    )
                  ) : (
                    <Button
                      className="w-full text-xs font-bold gap-1.5 bg-coral text-primary-foreground hover:bg-coral/90"
                      disabled={isBusy}
                      onClick={() => void handleUpgrade(plan)}
                    >
                      {isBusy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Zap className="size-4 fill-current" />
                      )}
                      {isBusy
                        ? "Processing Checkout..."
                        : `Upgrade to ${plan.name} (${formatPlanPrice(plan)}${formatInterval(plan.interval)})`}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
