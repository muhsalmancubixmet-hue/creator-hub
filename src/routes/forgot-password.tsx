import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordPage } from "@/components/auth-pages";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Influencers.com" },
      {
        name: "description",
        content: "Request a single-use password reset link for your Creator Hub account.",
      },
    ],
  }),
  component: ForgotPasswordPage,
});
