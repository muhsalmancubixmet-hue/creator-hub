import { useEffect, useState } from "react";
import { creatorApi, type BillingPlanDto, type BillingSubscriptionDto } from "./creator-api";
import { authService } from "./auth-service";

export type CreatorPlanTier = "FREE" | "PRO";

interface SubscriptionStoreState {
  plans: BillingPlanDto[];
  subscription: BillingSubscriptionDto | null;
  loading: boolean;
  error: string | null;
  aiCreditsRemaining: number | null;
  initialized: boolean;
}

const storeState: SubscriptionStoreState = {
  plans: [],
  subscription: null,
  loading: false,
  error: null,
  aiCreditsRemaining: null,
  initialized: false,
};

let inflightFetch: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => fn());
}

function isSubscriptionActive(sub: BillingSubscriptionDto | null): boolean {
  if (!sub || !sub.plan) return false;
  return sub.status === "ACTIVE" || sub.status === "TRIALING";
}

function resolveIsPro(plans: BillingPlanDto[], sub: BillingSubscriptionDto | null): boolean {
  if (!isSubscriptionActive(sub) || !sub?.plan) return false;
  const matched = plans.find((p) => p.id === sub.plan);
  if (matched) {
    return matched.price_cents > 0;
  }
  const name = (sub.plan_name || "").toLowerCase();
  return name.includes("pro") || name.includes("growth") || name.includes("plus");
}

export function resetCreatorSubscriptionStore(): void {
  storeState.plans = [];
  storeState.subscription = null;
  storeState.loading = false;
  storeState.error = null;
  storeState.aiCreditsRemaining = null;
  storeState.initialized = false;
  inflightFetch = null;
  notify();
}

if (typeof window !== "undefined") {
  window.addEventListener("creator:session-cleared", () => {
    resetCreatorSubscriptionStore();
  });
}

export async function refreshCreatorSubscription(force = false): Promise<void> {
  if (!authService.isAuthenticated()) {
    storeState.plans = [];
    storeState.subscription = null;
    storeState.loading = false;
    storeState.error = null;
    storeState.initialized = true;
    notify();
    return;
  }

  if (inflightFetch && !force) {
    return inflightFetch;
  }

  storeState.loading = true;
  storeState.error = null;
  notify();

  inflightFetch = (async () => {
    try {
      const [plans, subscription] = await Promise.all([
        creatorApi.getBillingPlans("INFLUENCER"),
        creatorApi.getBillingSubscription(),
      ]);
      storeState.plans = Array.isArray(plans) ? plans : [];
      storeState.subscription = subscription || null;
      storeState.error = null;
      storeState.initialized = true;
    } catch (err: any) {
      storeState.error =
        err?.response?.data?.detail || "Unable to load subscription and billing plans.";
      storeState.initialized = true;
    } finally {
      storeState.loading = false;
      inflightFetch = null;
      notify();
    }
  })();

  return inflightFetch;
}

export function syncAiQuota(remainingCredits?: number | null): void {
  if (remainingCredits === undefined) return;
  storeState.aiCreditsRemaining = remainingCredits;
  notify();
}

export async function cancelCreatorSubscriptionRenewal(): Promise<BillingSubscriptionDto> {
  const updated = await creatorApi.cancelSubscription();
  storeState.subscription = updated;
  notify();
  return updated;
}

export async function resumeCreatorSubscriptionRenewal(): Promise<BillingSubscriptionDto> {
  const updated = await creatorApi.resumeSubscription();
  storeState.subscription = updated;
  notify();
  return updated;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if ((window as any).Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean((window as any).Razorpay)), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const timeout = window.setTimeout(() => resolve(false), 10000);
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve(Boolean((window as any).Razorpay));
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      resolve(false);
    };
    document.head.appendChild(script);
  });
}

export interface RazorpayCheckoutResult {
  status: "success" | "cancelled" | "unavailable";
  message: string;
}

export async function startPlanCheckout(params: {
  planId: string;
  prefill?: { name?: string; email?: string };
}): Promise<RazorpayCheckoutResult> {
  const order = await creatorApi.createCheckoutOrder(params.planId);

  if (!order.key_id || !order.order_id) {
    return {
      status: "unavailable",
      message:
        "Razorpay checkout is not configured on the server yet. Please try again later or contact support.",
    };
  }

  const loaded = await loadRazorpayCheckoutScript();
  const RazorpayCtor = typeof window !== "undefined" ? (window as any).Razorpay : undefined;
  if (!loaded || typeof RazorpayCtor !== "function") {
    return {
      status: "unavailable",
      message:
        "Unable to load Razorpay Checkout. Check your internet connection or disable script blockers and retry.",
    };
  }

  return new Promise<RazorpayCheckoutResult>((resolve, reject) => {
    let settled = false;
    const rzp = new RazorpayCtor({
      key: order.key_id,
      amount: order.amount_cents,
      currency: order.currency,
      name: "Influencers.com",
      description: order.plan_name,
      order_id: order.order_id,
      prefill: {
        ...(params.prefill?.name ? { name: params.prefill.name } : {}),
        ...(params.prefill?.email ? { email: params.prefill.email } : {}),
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        if (settled) return;
        settled = true;
        try {
          await creatorApi.verifyCheckoutPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            plan_id: order.plan_id,
          });
          await refreshCreatorSubscription(true);
          resolve({
            status: "success",
            message: `${order.plan_name} is now active on your account.`,
          });
        } catch (err: any) {
          reject(
            new Error(
              err?.response?.data?.detail ||
                "Payment verification failed. If you were charged, please contact support.",
            ),
          );
        }
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          resolve({
            status: "cancelled",
            message: "Checkout closed before payment completion.",
          });
        },
      },
    });

    rzp.on("payment.failed", (failure: any) => {
      if (settled) return;
      settled = true;
      reject(new Error(failure?.error?.description || "Payment failed. Please try again."));
    });

    rzp.open();
  });
}

function getSnapshot() {
  const isPro = resolveIsPro(storeState.plans, storeState.subscription);
  const tier: CreatorPlanTier = isPro ? "PRO" : "FREE";
  const activePlan = storeState.plans.find((p) => p.id === storeState.subscription?.plan) || null;
  return {
    plans: storeState.plans,
    subscription: storeState.subscription,
    activePlan,
    tier,
    isPro,
    loading: storeState.loading,
    error: storeState.error,
    aiCredits: storeState.aiCreditsRemaining,
    cancelAtPeriodEnd: Boolean(storeState.subscription?.cancel_at_period_end),
    currentPeriodEnd: storeState.subscription?.current_period_end || null,
  };
}

export function useCreatorSubscription() {
  const [snapshot, setSnapshot] = useState(getSnapshot);

  useEffect(() => {
    const update = () => setSnapshot(getSnapshot());
    listeners.add(update);
    if (!storeState.initialized && !inflightFetch) {
      void refreshCreatorSubscription();
    } else {
      update();
    }
    return () => {
      listeners.delete(update);
    };
  }, []);

  return {
    ...snapshot,
    refresh: () => refreshCreatorSubscription(true),
    startCheckout: startPlanCheckout,
    cancelRenewal: cancelCreatorSubscriptionRenewal,
    resumeRenewal: resumeCreatorSubscriptionRenewal,
  };
}
