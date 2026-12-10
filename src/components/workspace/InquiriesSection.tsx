import { Link, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ComposeDialog, EmptyState, ListSkeleton } from "@/components/workspace-extras";
import { BrandTrustDialog } from "@/components/brand-trust-dialog";
import { Badge, PageTop, WorkspacePageSkeleton } from "@/components/workspace-shared";
import { cn } from "@/lib/utils";
import { creatorApi } from "@/lib/creator-api";
import { useCurrentCreator, type WorkspaceInquiryItem } from "@/lib/creator-profile-context";
import { useInquirySocket } from "@/lib/use-inquiry-socket";
import { getBrandReputation } from "@/data/brand-trust-data";
import {
  detectMessageIntent,
  getSmartReplies,
  polishQuickCue,
} from "@/lib/chat-smart-reply-engine";
import { useCreatorSubscription } from "@/lib/creator-subscription";
import { aiServiceAdapter } from "@/lib/ai-service-adapter";
import { detectContactLeakage, reportFlaggedContactAttempt } from "@/lib/contact-guard";

export default function InquiriesSection() {
  const {
    profile,
    inquiries,
    inquiriesLoading,
    inquiriesError,
    refreshInquiries,
    markInquiryAsRead,
  } = useCurrentCreator();
  const routeSearch = useRouterState({
    select: (s) => s.location.search as { inquiry?: string } | undefined,
  });
  const requestedInquiryId = routeSearch?.inquiry;

  const [tab, setTab] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [active, setActive] = useState<WorkspaceInquiryItem | null>(() => inquiries[0] ?? null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [compose, setCompose] = useState(false);

  useEffect(() => {
    if (requestedInquiryId && inquiries.length > 0) {
      const target = inquiries.find((i) => i.id === requestedInquiryId);
      if (target) {
        setActive(target);
        setMobileShowThread(true);
        return;
      }
    }
    if (!active && inquiries.length > 0) {
      setActive(inquiries[0] ?? null);
    } else if (active && !inquiries.some((i) => i.id === active.id)) {
      setActive(inquiries[0] ?? null);
    }
  }, [inquiries, active, requestedInquiryId]);

  useEffect(() => {
    if (
      active &&
      (!active.is_read || (active.unread_count !== undefined && active.unread_count > 0))
    ) {
      void markInquiryAsRead(active.id);
    }
  }, [active?.id]);

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { All: inquiries.length };
    for (const item of inquiries) {
      counts[item.status] = (counts[item.status] || 0) + 1;
    }
    return counts;
  }, [inquiries]);

  const handleShareMediaKit = () => {
    const shareUrl = profile.profileUrl
      ? profile.profileUrl.startsWith("http")
        ? profile.profileUrl
        : `${window.location.origin}${profile.profileUrl.startsWith("/") ? "" : "/"}${profile.profileUrl}`
      : `${window.location.origin}/media-kit`;
    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(shareUrl)
        .then(() => toast.success("Media kit share link copied to clipboard!"))
        .catch(() => toast.info(`Media kit link: ${shareUrl}`));
    } else {
      toast.info(`Media kit link: ${shareUrl}`);
    }
  };

  if (inquiriesLoading && inquiries.length === 0) {
    return <WorkspacePageSkeleton />;
  }

  if (inquiriesError && inquiries.length === 0) {
    return (
      <div className="space-y-4">
        <PageTop label="COLLABORATIONS, ORGANIZED" />
        <div className="creator-card border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{inquiriesError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshInquiries()}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  if (inquiries.length === 0) {
    return (
      <div>
        <ComposeDialog
          open={compose}
          onOpenChange={setCompose}
          onSent={() => void refreshInquiries()}
        />
        <PageTop label="COLLABORATIONS, ORGANIZED">
          <Button onClick={() => setCompose(true)} disabled={inquiries.length === 0}>
            <Pencil />
            New message
          </Button>
        </PageTop>
        <EmptyState
          title="Inbox zero"
          description="You have no active brand inquiries yet."
          actionLabel="Share Media Kit"
          onAction={handleShareMediaKit}
        />
      </div>
    );
  }

  const tabsList = ["All", "New", "Responded", "Negotiating", "Accepted", "Declined"];

  const visible = inquiries.filter((i) => {
    const matchesTab = tab === "All" || i.status === tab;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      i.business.toLowerCase().includes(q) ||
      i.campaign.toLowerCase().includes(q) ||
      i.message.toLowerCase().includes(q);
    return matchesTab && matchesQuery;
  });

  return (
    <div>
      <ComposeDialog
        open={compose}
        onOpenChange={setCompose}
        to={active?.business}
        inquiryId={active?.id}
        onSent={() => void refreshInquiries()}
      />
      <PageTop label="COLLABORATIONS, ORGANIZED">
        <Button onClick={() => setCompose(true)}>
          <Pencil />
          New message
        </Button>
      </PageTop>
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="mb-5 max-w-full overflow-x-auto"
      >
        <TabsList>
          {tabsList.map((x) => (
            <TabsTrigger key={x} value={x}>
              {x} ({tabCounts[x] ?? 0})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="creator-card grid h-[calc(100dvh-16rem)] min-h-[440px] overflow-hidden lg:h-[680px] lg:max-h-[calc(100vh-14rem)] lg:min-h-[520px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left Conversations List (hidden on mobile when thread is open) */}
        <div
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden border-b lg:border-b-0 lg:border-r",
            mobileShowThread ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="border-b p-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                placeholder="Search brands or campaigns..."
              />
            </div>
          </div>
          <div className="flex-1 min-h-0 divide-y overflow-y-auto">
            {!visible.length && (
              <div className="p-4">
                <EmptyState
                  title="No matching threads"
                  text={`No ${tab.toLowerCase()} inquiries match your search.`}
                  cta="Write First Message"
                  onCta={() => setCompose(true)}
                />
              </div>
            )}
            {visible.map((i) => {
                const isSelected = active?.id === i.id;
                const isUnread = !i.is_read || (i.unread_count !== undefined && i.unread_count > 0);
                const isAccepted = i.status?.toLowerCase() === "accepted";
                const isDeclined = i.status?.toLowerCase() === "declined";

                return (
                  <button
                    type="button"
                    key={i.id}
                    onClick={() => {
                      setActive(i);
                      setMobileShowThread(true);
                      if (isUnread) void markInquiryAsRead(i.id);
                    }}
                    className={cn(
                      "relative w-full border-b p-4 text-left transition-colors hover:bg-muted/40",
                      isSelected
                        ? "bg-coral-soft/50 ring-1 ring-inset ring-coral/20"
                        : isUnread
                          ? "bg-muted/20"
                          : "",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isUnread && (
                          <span
                            className="size-2 shrink-0 rounded-full bg-coral animate-pulse"
                            title="Unread inquiry"
                          />
                        )}
                        <strong
                          className={cn(
                            "truncate text-sm",
                            isUnread
                              ? "font-black text-foreground"
                              : "font-semibold text-foreground/85",
                          )}
                        >
                          {i.business}
                        </strong>
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{i.date}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "truncate text-xs",
                          isUnread
                            ? "font-bold text-foreground"
                            : "font-medium text-muted-foreground",
                        )}
                      >
                        {i.campaign}
                      </p>
                      <Badge
                        tone={
                          isAccepted
                            ? "teal"
                            : isDeclined
                              ? "neutral"
                              : isUnread
                                ? "coral"
                                : "neutral"
                        }
                        className="shrink-0 text-[9px] uppercase px-1.5 py-0.5"
                      >
                        {isAccepted
                          ? "Accepted"
                          : isDeclined
                            ? "Declined"
                            : isUnread
                              ? "New"
                              : i.status}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground/80">{i.message}</p>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Right Active Conversation Thread */}
        <div
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden",
            mobileShowThread ? "flex" : "hidden lg:flex",
          )}
        >
          <Conversation
            inquiry={active}
            onBackMobile={() => setMobileShowThread(false)}
            onStatusChanged={(newStatus) => {
              setActive((prev) => (prev ? { ...prev, status: newStatus } : null));
            }}
            onReplied={() => void refreshInquiries()}
          />
        </div>
      </div>
    </div>
  );
}

function Conversation({
  inquiry,
  onBackMobile,
  onStatusChanged,
  onReplied,
}: {
  inquiry: WorkspaceInquiryItem | null;
  onBackMobile?: () => void;
  onStatusChanged?: (status: string) => void;
  onReplied?: () => void;
}) {
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      sender: string;
      sender_name?: string;
      body: string;
      created_at: string;
      is_from_business?: boolean;
      is_from_brand?: boolean;
      is_from_creator?: boolean;
      is_me?: boolean;
    }>
  >([]);
  const [reply, setReply] = useState("");
  const [compose, setCompose] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"accept" | "decline" | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const [quickCue, setQuickCue] = useState("");
  const [showCueBar, setShowCueBar] = useState(false);

  const contactGuard = useMemo(() => detectContactLeakage(reply), [reply]);

  const lastBrandMessage = useMemo(() => {
    const brandMsgs = messages.filter(
      (m) => m.is_from_business || m.is_from_brand || (!m.is_me && !m.is_from_creator),
    );
    if (brandMsgs.length > 0) {
      return brandMsgs[brandMsgs.length - 1]?.body || inquiry?.message || "";
    }
    return inquiry?.message || "";
  }, [messages, inquiry?.message]);

  const detectedIntent = useMemo(() => {
    return detectMessageIntent(lastBrandMessage);
  }, [lastBrandMessage]);

  const smartReplies = useMemo(() => {
    return getSmartReplies(
      lastBrandMessage,
      inquiry?.business || "",
      inquiry?.campaign,
      inquiry?.budget,
    );
  }, [lastBrandMessage, inquiry?.business, inquiry?.campaign, inquiry?.budget]);

  const { isPro, aiCredits } = useCreatorSubscription();
  const [isPolishing, setIsPolishing] = useState(false);

  const handlePolishCue = async () => {
    if (!quickCue.trim()) return;

    setIsPolishing(true);
    try {
      const res = await aiServiceAdapter.polishChatReply({
        brandName: inquiry?.business || "Brand",
        ...(inquiry?.campaign ? { campaignName: inquiry.campaign } : {}),
        lastBrandMessage,
        creatorCue: quickCue,
        chatHistory: messages.map((m) => ({
          sender: m.sender_name || (m.is_me ? "You" : inquiry?.business || "Brand"),
          body: m.body,
          isMe: Boolean(m.is_me || m.is_from_creator),
        })),
      });

      setReply(res.text);
      setQuickCue("");
      setShowCueBar(false);

      if (res.provider === "gemini" || res.provider === "backend-proxy") {
        toast.success("Polished with AI Assistant!");
      } else {
        toast.success("AI polished your message!");
      }
    } catch (err: any) {
      if (err?.response?.status === 402) {
        toast.error(
          err?.response?.data?.detail || "Free AI quota reached! Upgrade to Pro Creator.",
        );
        return;
      }
      if (err?.response?.status === 429) {
        toast.error("Too many AI requests. Please wait a moment and try again.");
        return;
      }
      const fallback = polishQuickCue(quickCue, inquiry?.business || "", lastBrandMessage);
      setReply(fallback);
      setShowCueBar(false);
    } finally {
      setIsPolishing(false);
    }
  };

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isAccepted = inquiry?.status?.toLowerCase() === "accepted";
  const isDeclined = inquiry?.status?.toLowerCase() === "declined";
  const isNegotiating = inquiry?.status?.toLowerCase() === "negotiating";
  const brandRep = inquiry ? getBrandReputation(inquiry.business) : null;

  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const {
    isConnected,
    sendMessage: sendWsMessage,
    markRead,
  } = useInquirySocket({
    inquiryId: inquiry ? inquiry.id : null,
    token,
    onNewMessage: (newMsg) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [
          ...prev,
          {
            id: newMsg.id,
            sender: newMsg.sender_name,
            sender_name: newMsg.sender_name,
            body: newMsg.body,
            created_at: newMsg.created_at,
            is_from_business: newMsg.sender_role === "business",
            is_from_creator: newMsg.sender_role === "creator",
            is_me: newMsg.sender_role === "creator",
          },
        ];
      });
      onReplied?.();
    },
    onMessagesRead: () => {},
    onError: (err) => {
      toast.error(err.detail);
    },
  });

  const loadMessages = useCallback(async () => {
    if (!inquiry || inquiry.id === "empty") {
      setMessages([]);
      setLoadingMessages(false);
      setMessagesError(null);
      return;
    }
    setLoadingMessages(true);
    setMessagesError(null);
    try {
      const data: any = await creatorApi.getInquiryMessages(inquiry.id);
      const msgList = Array.isArray(data) ? data : (data?.results ?? []);
      setMessages(msgList);
      markRead();
    } catch (err: any) {
      setMessagesError(err?.response?.data?.detail || "Could not load conversation messages.");
    } finally {
      setLoadingMessages(false);
    }
  }, [inquiry?.id]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages.length]);

  if (!inquiry) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
        Select an inquiry from the inbox to view thread
      </div>
    );
  }

  const handleSendReply = async () => {
    if (!reply.trim()) {
      return;
    }

    if (contactGuard.isBlocked) {
      toast.error(contactGuard.reason);
      void reportFlaggedContactAttempt({
        portal: "CREATOR_HUB",
        threadId: inquiry.id,
        counterpartyName: inquiry.business,
        rawText: reply,
        violations: contactGuard.violations,
      });
      return;
    }

    const text = reply.trim();
    setSending(true);
    setReply("");

    const sentOverWs = sendWsMessage(text);
    if (!sentOverWs) {
      try {
        await creatorApi.sendInquiryMessage(inquiry.id, text);
        toast.success("Reply dispatched to brand!");
        onReplied?.();
        const data: any = await creatorApi.getInquiryMessages(inquiry.id);
        const msgList = Array.isArray(data) ? data : (data?.results ?? []);
        setMessages(msgList);
      } catch {
        toast.error("Failed to deliver reply");
      }
    } else {
      toast.success("Reply dispatched to brand!");
      onReplied?.();
    }
    setSending(false);
  };

  const handleAccept = async () => {
    if (!inquiry) return;
    setUpdatingStatus(true);
    try {
      await creatorApi.updateInquiryStatus(inquiry.id, "ACCEPTED");
      toast.success("Inquiry accepted! Collaboration workspace ready.");
      setConfirmAction(null);
      onStatusChanged?.("Accepted");
      onReplied?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update inquiry status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDecline = async () => {
    if (!inquiry) return;
    setUpdatingStatus(true);
    try {
      await creatorApi.updateInquiryStatus(inquiry.id, "DECLINED");
      toast.warning("Inquiry declined");
      setConfirmAction(null);
      onStatusChanged?.("Declined");
      onReplied?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update inquiry status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleNegotiate = async () => {
    if (!inquiry) return;
    try {
      await creatorApi.updateInquiryStatus(inquiry.id, "NEGOTIATING");
      toast.info("Status set to Negotiating. You can now reply to propose revised terms.");
      onStatusChanged?.("Negotiating");
      onReplied?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update inquiry status.");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between border-b p-4 shrink-0 bg-card/40 gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {onBackMobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0 size-8"
              onClick={onBackMobile}
              aria-label="Back to inbox"
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate font-extrabold">{inquiry.business}</h3>
              <button
                type="button"
                onClick={() => setTrustOpen(true)}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition cursor-pointer shrink-0"
                title="Click to view brand reviews"
              >
                <Star className="size-2.5 fill-amber-500 text-amber-500" />
                <span>{brandRep && brandRep.rating !== null ? brandRep.rating : "Unrated"}</span>
              </button>
            </div>
            <p className="truncate text-xs text-muted-foreground mt-0.5">
              {inquiry.campaign} · {inquiry.budget}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setTrustOpen(true)}
            className="h-7 text-[11px] gap-1 font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer hidden xl:inline-flex"
            title="Rate this brand or read verified reviews"
          >
            <Star className="size-3 fill-amber-500 text-amber-500" />
            Rate Brand
          </Button>
          {isAccepted && (
            <Button asChild size="sm" variant="secondary">
              <Link to="/collabs/$id" params={{ id: inquiry.id }}>
                Open workspace
              </Link>
            </Button>
          )}
          <Badge tone={isAccepted ? "teal" : isDeclined ? "neutral" : "coral"}>
            {inquiry.status}
          </Badge>
        </div>
      </div>

      <ComposeDialog
        open={compose}
        onOpenChange={setCompose}
        to={inquiry.business}
        inquiryId={inquiry.id}
        onSent={onReplied}
      />

      {/* Scrollable messages container */}
      <div
        ref={messagesContainerRef}
        className="flex-1 min-h-0 space-y-4 overflow-y-auto bg-muted/30 p-5 sm:p-6"
      >
        {loadingMessages && messages.length === 0 ? (
          <ListSkeleton rows={4} />
        ) : messagesError && messages.length === 0 ? (
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 text-center space-y-3">
            <p className="text-xs font-semibold text-destructive">{messagesError}</p>
            <Button variant="outline" size="sm" onClick={() => void loadMessages()}>
              <RefreshCw className="size-3.5" /> Retry
            </Button>
          </div>
        ) : messages.length > 0 ? (
          messages.map((m) => {
            const isMe = m.is_me ?? m.is_from_creator ?? (!m.is_from_business && !m.is_from_brand);
            return (
              <div
                key={m.id}
                className={cn(
                  "max-w-[78%] break-words rounded-2xl p-4 text-sm shadow-xs",
                  isMe
                    ? "ml-auto rounded-br-xs bg-primary text-primary-foreground"
                    : "mr-auto rounded-bl-xs border border-border bg-card text-card-foreground",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-3 text-[10px] opacity-75">
                  <span className="font-bold">
                    {isMe ? "You" : m.sender_name || inquiry.business}
                  </span>
                  <span>
                    {m.created_at
                      ? new Date(m.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </span>
                </div>
                <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
              </div>
            );
          })
        ) : (
          <>
            <div className="mr-auto max-w-[78%] break-words rounded-2xl rounded-bl-xs border border-border bg-card p-4 text-card-foreground shadow-xs">
              <div className="mb-1 flex items-center justify-between gap-3 text-[10px] opacity-75">
                <span className="font-bold">{inquiry.business}</span>
                <span>{inquiry.date}</span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap">{inquiry.message}</p>
            </div>
            <div className="ml-auto max-w-[78%] break-words rounded-2xl rounded-br-xs bg-primary/20 border border-primary/30 p-4 text-foreground text-xs shadow-xs">
              <p className="leading-relaxed text-muted-foreground italic">
                You can reply above to introduce yourself, discuss rates, or click Accept to begin
                milestone production.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Sticky Reply Composer with Contact Guard & AI Adapter */}
      <div className="border-t p-4 bg-card shrink-0">
        {contactGuard.isBlocked && (
          <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive animate-in fade-in duration-150">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-extrabold">Contact Sharing Blocked</p>
              <p className="text-[11px] opacity-90">{contactGuard.reason}</p>
            </div>
          </div>
        )}

        <div className="space-y-2 pb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                <Sparkles className="size-3 text-coral" /> Quick AI Responses:
              </span>
              {isPro ? (
                <span className="rounded-full bg-teal-soft border border-teal/30 px-2 py-0.5 text-[9px] font-extrabold text-teal flex items-center gap-1">
                  <Sparkles className="size-2.5" /> PRO GEMINI AI
                </span>
              ) : (
                <Link
                  to="/subscription"
                  className="rounded-full bg-amber-500/10 hover:bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 transition"
                  title="Click to view subscription plans and unlock unlimited Gemini AI"
                >
                  <span>
                    {aiCredits !== null ? `Free Trial (${aiCredits}/10 left)` : "Free AI Trial"}
                  </span>
                  <span className="underline font-extrabold">Upgrade</span>
                </Link>
              )}
              <span className="rounded-full bg-coral/10 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-coral">
                {detectedIntent} query
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCueBar((v) => !v)}
              className="text-[10px] font-bold text-coral hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Wand2 className="size-3" />
              {showCueBar ? "Hide Custom Cue" : "✨ Polish Custom Cue"}
            </button>
          </div>

          {showCueBar && (
            <div className="flex items-center gap-1.5 rounded-xl border border-coral/30 bg-coral-soft/30 p-2 animate-in fade-in slide-in-from-top-1 duration-150">
              <Input
                value={quickCue}
                onChange={(e) => setQuickCue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handlePolishCue();
                  }
                }}
                placeholder="Type rough note (e.g. 'Friday upload ready', 'Need 2 days more', 'hey how are you')..."
                className="h-7 text-xs bg-background"
              />
              <Button
                type="button"
                size="sm"
                className="h-7 px-3 text-[10px] font-bold shrink-0 gap-1"
                onClick={() => void handlePolishCue()}
                disabled={!quickCue.trim() || isPolishing}
              >
                {isPolishing ? (
                  <>
                    <Loader2 className="size-3 animate-spin" />
                    <span>Polishing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3" /> Polish
                  </>
                )}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {smartReplies.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant="outline"
                size="sm"
                className="h-6 text-[10px] gap-1 font-bold text-foreground border-border hover:border-coral/50 hover:bg-coral-soft/40 transition"
                onClick={() => setReply(opt.text)}
                title={opt.text}
              >
                <span>{opt.title}</span>
              </Button>
            ))}
          </div>
        </div>

        <Textarea
          aria-label="Reply to brand inquiry"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSendReply();
            }
          }}
          placeholder="Write a thoughtful reply… (Phone numbers & external links are blocked for Escrow safety)"
          rows={2}
          className={cn(
            "resize-none",
            contactGuard.isBlocked && "border-destructive focus-visible:ring-destructive",
          )}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isAccepted ? (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal">
                <Check className="size-4" /> Collaboration Accepted
              </div>
            ) : isDeclined ? (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-muted px-3 py-1.5 text-xs font-bold text-muted-foreground">
                <X className="size-4" /> Collaboration Declined
              </div>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setConfirmAction("accept")}>
                  <Check className="size-4" /> Accept
                </Button>
                {!isNegotiating ? (
                  <Button variant="outline" size="sm" onClick={handleNegotiate}>
                    Negotiate
                  </Button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    Negotiating
                  </span>
                )}
                <Button variant="ghost" size="sm" onClick={() => setConfirmAction("decline")}>
                  Decline
                </Button>
              </>
            )}
            <span className="hidden xl:inline-flex items-center gap-1 text-[10px] text-muted-foreground ml-1">
              <ShieldCheck className="size-3 text-teal" /> Escrow Protected
            </span>
          </div>
          <Button
            disabled={sending || !reply.trim() || contactGuard.isBlocked}
            onClick={() => void handleSendReply()}
          >
            <Send className="size-4" />
            {sending ? "Sending..." : "Reply"}
          </Button>
        </div>
      </div>

      <Dialog open={confirmAction !== null} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "accept"
                ? `Accept collaboration with ${inquiry.business}?`
                : `Decline inquiry from ${inquiry.business}?`}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "accept"
                ? `Accepting "${inquiry.campaign}" will open your milestone collaboration workspace.`
                : `Declining "${inquiry.campaign}" will mark this brand inquiry as closed.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={updatingStatus}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmAction === "decline" ? "destructive" : "default"}
              disabled={updatingStatus}
              onClick={() =>
                void (confirmAction === "accept" ? handleAccept() : handleDecline())
              }
            >
              {updatingStatus
                ? "Updating..."
                : confirmAction === "accept"
                  ? "Confirm Accept"
                  : "Confirm Decline"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BrandTrustDialog brandName={inquiry.business} open={trustOpen} onOpenChange={setTrustOpen} />
    </div>
  );
}
