import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, Check, Clock, MessageSquare, RefreshCw, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { milestoneSteps, type CollabMessage } from "@/lib/creator-data";
import { DropZone, ListSkeleton } from "@/components/workspace-extras";
import { WorkspacePageSkeleton } from "@/components/workspace-shared";
import { resolveMediaUrl, useCurrentCreator } from "@/lib/creator-profile-context";
import { creatorApi } from "@/lib/creator-api";
import { detectContactLeakage, reportFlaggedContactAttempt } from "@/lib/contact-guard";

export function CollabWorkspace({ id }: { id: string }) {
  const { inquiries, inquiriesLoading, inquiriesError, refreshInquiries } = useCurrentCreator();
  const matchedInquiry = inquiries.find((i) => i.id === id) || null;

  const collab = useMemo(() => {
    if (!matchedInquiry) return null;
    const validDate =
      matchedInquiry.date && !isNaN(new Date(matchedInquiry.date).getTime())
        ? matchedInquiry.date
        : new Date(Date.now() + 14 * 864e5).toISOString().split("T")[0] || "";
    return {
      id: matchedInquiry.id,
      brand: matchedInquiry.business,
      campaign: matchedInquiry.campaign,
      deliverables: "Sponsored collaboration deliverables",
      dueDate: validDate,
      currentStep: matchedInquiry.status === "Accepted" ? 2 : 0,
      messages: [] as CollabMessage[],
    };
  }, [matchedInquiry]);

  const [days, setDays] = useState<number | null>(null);
  const [file, setFile] = useState<{ name: string; url: string; video: boolean } | null>(null);
  const [uploadingDraft, setUploadingDraft] = useState(false);
  const [submittingDraft, setSubmittingDraft] = useState(false);
  const [publishingLive, setPublishingLive] = useState(false);
  const [step, setStep] = useState(0);
  const [liveUrl, setLiveUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [chat, setChat] = useState(false);
  const [msgs, setMsgs] = useState<CollabMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const [draft, setDraft] = useState("");
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatGuard = useMemo(() => detectContactLeakage(draft), [draft]);

  useEffect(() => {
    if (collab) {
      setStep((prev) => Math.max(prev, collab.currentStep));
    }
  }, [collab]);

  const loadMessages = useCallback(async () => {
    if (!matchedInquiry) return;
    setChatLoading(true);
    setChatError(null);
    try {
      const data: any = await creatorApi.getInquiryMessages(matchedInquiry.id);
      const list = Array.isArray(data) ? data : (data?.results ?? []);
      const mapped: CollabMessage[] = list.map((m: any) => ({
        id: m.id,
        from:
          (m.is_me ?? m.is_from_creator ?? (!m.is_from_business && !m.is_from_brand))
            ? "creator"
            : "brand",
        text: m.body || "",
        time: m.created_at
          ? new Date(m.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Recently",
      }));
      setMsgs(mapped);

      const liveMsg = [...mapped].reverse().find((m) => m.text.startsWith("Live post published:"));
      const draftMsg = [...mapped].reverse().find((m) => m.text.startsWith("Draft uploaded:"));

      if (liveMsg) {
        const parsedLiveUrl = liveMsg.text.replace(/^Live post published:\s*/i, "").trim();
        if (parsedLiveUrl) {
          setLiveUrl((prev) => prev || parsedLiveUrl);
        }
        setStep(5);
      } else if (draftMsg) {
        setStep((prev) => Math.max(prev, 3));
      }

      if (draftMsg) {
        const lines = draftMsg.text.split("\n");
        const nameLine = lines.find((l) => l.startsWith("Draft uploaded:"));
        const previewLine = lines.find((l) => l.startsWith("Preview:"));
        const notesLine = lines.find((l) => l.startsWith("Notes:"));
        const parsedName = nameLine ? nameLine.replace(/^Draft uploaded:\s*/i, "").trim() : "Draft";
        const parsedPreview = previewLine ? previewLine.replace(/^Preview:\s*/i, "").trim() : "";
        const parsedNotes = notesLine ? notesLine.replace(/^Notes:\s*/i, "").trim() : "";
        if (parsedPreview) {
          const isVid = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(parsedPreview);
          setFile((prev) => prev || { name: parsedName, url: parsedPreview, video: isVid });
        }
        if (parsedNotes) {
          setCaption((prev) => prev || parsedNotes);
        }
      }
    } catch (err: any) {
      setChatError(err?.response?.data?.detail || "Unable to load messages for this collaboration.");
    } finally {
      setChatLoading(false);
    }
  }, [matchedInquiry?.id]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages, chat]);

  useEffect(() => {
    if (chat && chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [msgs.length, chat]);

  useEffect(() => {
    if (collab?.dueDate) {
      const parsed = new Date(collab.dueDate).getTime();
      if (!isNaN(parsed)) {
        setDays(Math.ceil((parsed - Date.now()) / 864e5));
      } else {
        setDays(14);
      }
    }
  }, [collab]);

  const handleDraftFileSelected = async (selectedFile: File) => {
    const isVideo =
      selectedFile.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(selectedFile.name);
    setUploadingDraft(true);
    try {
      const res = await creatorApi.uploadMedia(selectedFile, isVideo ? "VIDEO" : "IMAGE");
      if (!res?.url) {
        toast.error("Upload failed: no media URL returned.");
        return;
      }
      setFile({
        name: selectedFile.name,
        url: res.url,
        video: isVideo,
      });
      toast.success("Draft media uploaded!");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to upload draft media.");
    } finally {
      setUploadingDraft(false);
    }
  };

  const handleSubmitDraft = async () => {
    if (!matchedInquiry || !file) return;
    setSubmittingDraft(true);
    try {
      const resolvedUrl = resolveMediaUrl(file.url) || file.url;
      const bodyParts = [`Draft uploaded: ${file.name}`, `Preview: ${resolvedUrl}`];
      if (caption.trim()) {
        bodyParts.push(`Notes: ${caption.trim()}`);
      }
      const messageBody = bodyParts.join("\n");
      await creatorApi.sendInquiryReply(matchedInquiry.id, { body: messageBody });
      setStep(3);
      setMsgs((m) => [
        ...m,
        {
          id: `m-${Date.now()}`,
          from: "creator",
          text: messageBody,
          time: "Just now",
          revision: "In review",
        },
      ]);
      void refreshInquiries();
      toast.success("Draft submitted to brand thread for review!");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to submit draft.");
    } finally {
      setSubmittingDraft(false);
    }
  };

  const handlePublishLive = async () => {
    if (!matchedInquiry) return;
    const trimmed = liveUrl.trim();
    if (!trimmed || (!trimmed.startsWith("https://") && !trimmed.startsWith("http://"))) {
      toast.error("Please enter the published post URL (starting with https://).");
      return;
    }

    setPublishingLive(true);
    try {
      const messageBody = `Live post published: ${trimmed}`;
      await creatorApi.sendInquiryReply(matchedInquiry.id, { body: messageBody });
      setStep(5);
      setMsgs((m) => [
        ...m,
        {
          id: `m-${Date.now()}`,
          from: "creator",
          text: messageBody,
          time: "Just now",
          revision: "Approved",
        },
      ]);
      void refreshInquiries();
      toast.success("Published Live milestone recorded and shared with the brand!");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to submit live URL.");
    } finally {
      setPublishingLive(false);
    }
  };

  if (inquiriesLoading && !collab) {
    return <WorkspacePageSkeleton />;
  }

  if (inquiriesError && !collab) {
    return (
      <div className="creator-card border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
        <AlertCircle className="mx-auto size-8 text-destructive" />
        <p className="text-sm font-semibold text-destructive">{inquiriesError}</p>
        <Button variant="outline" size="sm" onClick={() => void refreshInquiries()}>
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      </div>
    );
  }

  if (!collab || !matchedInquiry) {
    return (
      <div className="creator-card p-10 text-center">
        <h2 className="font-display text-3xl">Collaboration not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This collaboration workspace is linked to an accepted brand inquiry.
        </p>
        <Button asChild className="mt-5">
          <Link to="/inquiries">Back to inquiries</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/inquiries"
        className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3" />
        Back
      </Link>
      <div className="creator-card flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-xs font-bold text-coral">{collab.brand.toUpperCase()}</p>
          <h2 className="font-display text-3xl sm:text-4xl">{collab.campaign}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{collab.deliverables}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold",
              days !== null && days <= 7 ? "bg-coral-soft text-coral" : "bg-teal-soft text-teal",
            )}
          >
            <Clock className="size-3" />
            {days === null
              ? `Due ${collab.dueDate}`
              : days < 0
                ? `${-days} days overdue`
                : `Due in ${days} days`}
          </span>
          <Button variant="outline" onClick={() => setChat(true)}>
            <MessageSquare />
            Brand chat
          </Button>
        </div>
      </div>

      <ol className="creator-card grid gap-3 p-5 sm:grid-cols-5" aria-label="Milestones">
        {milestoneSteps.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? "step" : undefined}
            className="flex items-center gap-3 sm:flex-col sm:text-center"
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full text-xs font-extrabold",
                i < step
                  ? "bg-teal text-primary-foreground"
                  : i === step
                    ? "bg-coral text-primary-foreground ring-4 ring-coral-soft"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span
              className={cn(
                "text-xs font-bold",
                i === step ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s}
              {i === step && <span className="block text-[10px] text-coral">Active</span>}
            </span>
          </li>
        ))}
      </ol>

      <section className="creator-card space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Deliverables</h3>
          {step >= 5 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-teal">
              <Check className="size-4" /> Published Live
            </span>
          )}
        </div>

        {step >= 5 ? (
          <div className="rounded-xl border border-teal/40 bg-teal-soft/40 p-5 space-y-2">
            <div className="flex items-center gap-2 text-teal font-extrabold text-sm">
              <Check className="size-5" /> All 5 Milestones Completed & Published Live!
            </div>
            {liveUrl && (
              <p className="text-xs text-muted-foreground">
                Live Post URL:{" "}
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all font-bold underline text-foreground"
                >
                  {liveUrl}
                </a>
              </p>
            )}
          </div>
        ) : (
          <>
            {file ? (
              <div className="relative overflow-hidden rounded-md bg-muted">
                {file.video ? (
                  <video
                    src={resolveMediaUrl(file.url) || file.url}
                    controls
                    className="max-h-60 w-full"
                  />
                ) : (
                  <div className="flex justify-center bg-muted/40 p-2">
                    <img
                      src={resolveMediaUrl(file.url) || file.url}
                      alt="Draft preview"
                      className="max-h-60 w-auto rounded-lg object-contain shadow-sm"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between p-3 text-xs">
                  <span className="truncate font-bold">{file.name}</span>
                  {step < 3 && (
                    <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <DropZone disabled={uploadingDraft} onFile={(f) => void handleDraftFileSelected(f)} />
            )}

            {uploadingDraft && (
              <p className="text-xs font-semibold text-muted-foreground">
                Uploading draft media to server...
              </p>
            )}

            <label className="grid gap-2 text-xs font-bold">
              Caption / notes
              <Textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption, hashtags and notes for the brand…"
                disabled={step >= 3}
              />
            </label>

            {step < 3 && (
              <Button
                disabled={!file || uploadingDraft || submittingDraft}
                onClick={() => void handleSubmitDraft()}
              >
                <Send /> {submittingDraft ? "Submitting..." : "Submit Draft for Review"}
              </Button>
            )}

            {step === 3 && (
              <div className="mt-4 rounded-xl border border-coral/30 bg-coral-soft/30 p-4 space-y-3">
                <div>
                  <p className="font-extrabold text-xs text-coral">
                    Step 4 Active: Brand Feedback & Approval
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Draft is with {collab.brand}. Once approved, publish the post on social media
                    and paste the live URL below to complete Milestone 5.
                  </p>
                </div>

                <label className="grid gap-1.5 text-xs font-bold">
                  Published live URL (Instagram / YouTube / TikTok)
                  <Input
                    type="url"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://instagram.com/reel/… or https://youtube.com/shorts/…"
                  />
                  {liveUrl.trim().length > 0 &&
                    !liveUrl.trim().startsWith("https://") &&
                    !liveUrl.trim().startsWith("http://") && (
                      <span className="text-[11px] font-medium text-destructive">
                        Enter a valid URL starting with https:// or http://
                      </span>
                    )}
                </label>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    className="rounded-xl text-xs font-semibold"
                    disabled={publishingLive || !liveUrl.trim()}
                    onClick={() => void handlePublishLive()}
                  >
                    <Check className="size-3.5 mr-1" />{" "}
                    {publishingLive ? "Submitting..." : "Publish Live & Complete Milestone"}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <Sheet open={chat} onOpenChange={setChat}>
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{collab.brand}</SheetTitle>
            <SheetDescription>Conversation and revision history</SheetDescription>
          </SheetHeader>
          <div ref={chatContainerRef} className="flex-1 min-h-0 space-y-3 overflow-y-auto p-4">
            {chatLoading && msgs.length === 0 ? (
              <ListSkeleton rows={4} />
            ) : chatError && msgs.length === 0 ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-center space-y-2">
                <p className="text-xs font-semibold text-destructive">{chatError}</p>
                <Button variant="outline" size="sm" onClick={() => void loadMessages()}>
                  <RefreshCw className="size-3.5" /> Retry
                </Button>
              </div>
            ) : msgs.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                No messages yet. Start the conversation with {collab.brand}.
              </div>
            ) : (
              msgs.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[82%] rounded-2xl p-3.5 text-sm shadow-xs",
                    m.from === "creator"
                      ? "ml-auto rounded-br-xs bg-primary text-primary-foreground"
                      : "mr-auto rounded-bl-xs border border-border bg-card text-card-foreground",
                  )}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                  <div
                    className={cn(
                      "mt-1.5 flex items-center gap-2 text-[10px]",
                      m.from === "creator" ? "text-primary-foreground/75" : "text-muted-foreground",
                    )}
                  >
                    <span className="font-semibold">
                      {m.from === "creator" ? "You" : collab.brand}
                    </span>
                    <span>·</span>
                    <span>{m.time}</span>
                    {m.revision && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-extrabold",
                          m.revision === "Approved"
                            ? "bg-teal-soft text-teal"
                            : "bg-coral-soft text-coral",
                        )}
                      >
                        {m.revision}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          {chatGuard.isBlocked && (
            <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-extrabold">Contact Sharing Blocked</p>
                <p className="text-[11px] opacity-90">{chatGuard.reason}</p>
              </div>
            </div>
          )}
          <form
            className="flex gap-2 border-t p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!draft.trim() || sendingChat) return;
              if (chatGuard.isBlocked) {
                toast.error(chatGuard.reason);
                void reportFlaggedContactAttempt({
                  portal: "CREATOR_HUB",
                  threadId: matchedInquiry.id,
                  counterpartyName: collab.brand,
                  rawText: draft,
                  violations: chatGuard.violations,
                });
                return;
              }
              const text = draft.trim();
              setSendingChat(true);
              setDraft("");
              try {
                await creatorApi.sendInquiryReply(matchedInquiry.id, { body: text });
                setMsgs((m) => [
                  ...m,
                  { id: `m${Date.now()}`, from: "creator", text, time: "Just now" },
                ]);
              } catch (err: any) {
                setDraft(text);
                toast.error(err?.response?.data?.detail || "Failed to send message.");
              } finally {
                setSendingChat(false);
              }
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message the brand…"
              aria-label="Message the brand"
              className={cn(chatGuard.isBlocked && "border-destructive focus-visible:ring-destructive")}
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={!draft.trim() || sendingChat || chatGuard.isBlocked}
            >
              <Send />
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
