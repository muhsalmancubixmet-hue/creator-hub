import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordPage } from "@/components/auth-pages";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Create New Password — Influencers.com" },
      {
        name: "description",
        content: "Choose a new password for your Influencers.com Creator Hub account.",
      },
    ],
  }),
  component: ResetPasswordPage,
});
