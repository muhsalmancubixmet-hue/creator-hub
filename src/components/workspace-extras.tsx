import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, ImagePlus, Inbox, Plus, Send, ShieldAlert, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { detectContactLeakage, reportFlaggedContactAttempt } from "@/lib/contact-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categories, currencies } from "@/lib/platform-config";
import { creatorApi } from "@/lib/creator-api";
import {
  useCurrentCreator,
  type CreatorProfileData,
  type WorkspacePortfolioItem,
  type WorkspaceServiceItem,
} from "@/lib/creator-profile-context";

type Open = { open: boolean; onOpenChange: (v: boolean) => void };
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-2 text-xs font-bold">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Real file input with multipart upload mutation and instant preview. */
export function useImagePicker(
  initial: string,
  fileType: "AVATAR" | "COVER" | "IMAGE" | "VIDEO" = "AVATAR",
  onUploaded?: (url: string) => void,
  accept = "image/*",
) {
  const [src, setSrc] = useState(initial);
  const [isVideo, setIsVideo] = useState(() => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(initial));
  const [uploading, setUploading] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSrc(initial);
    setIsVideo(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(initial));
  }, [initial]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;

    const detectedVideo = f.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(f.name);
    const uploadType = detectedVideo ? "VIDEO" : fileType === "VIDEO" ? "IMAGE" : fileType;

    // Instant local preview
    const localUrl = URL.createObjectURL(f);
    setSrc(localUrl);
    setIsVideo(detectedVideo);

    // Live multipart upload
    setUploading(true);
    try {
      const res = await creatorApi.uploadMedia(f, uploadType);
      if (res?.url) {
        setSrc(res.url);
        URL.revokeObjectURL(localUrl);
        const label =
          uploadType === "AVATAR"
            ? "Avatar"
            : uploadType === "COVER"
              ? "Cover"
              : detectedVideo
                ? "Video"
                : "Portfolio";
        toast.success(`${label} uploaded successfully!`);
        onUploaded?.(res.url);
      } else {
        setSrc(initial);
        setIsVideo(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(initial));
        URL.revokeObjectURL(localUrl);
        toast.error("Upload did not return a media URL. Please try again.");
      }
    } catch (err: any) {
      setSrc(initial);
      setIsVideo(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(initial));
      URL.revokeObjectURL(localUrl);
      const msg = err?.response?.data?.detail || "Media upload failed. Please try again.";
      toast.error(msg);
    } finally {
      setUploading(false);
      if (ref.current) ref.current.value = "";
    }
  };

  const input = (
    <input ref={ref} type="file" accept={accept} className="hidden" onChange={handleFileChange} />
  );

  const reset = () => {
    setSrc(initial);
    setIsVideo(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(initial));
    if (ref.current) ref.current.value = "";
  };

  return { src, isVideo, input, pick: () => ref.current?.click(), uploading, reset };
}

export function EditProfileDrawer({
  open,
  onOpenChange,
  onSaved,
  initialProfile,
}: Open & { onSaved?: () => void; initialProfile?: Partial<CreatorProfileData> }) {
  const { profile: currentProfile, refreshProfile } = useCurrentCreator();
  const profile = initialProfile || currentProfile;
  const [name, setName] = useState(profile.displayName || profile.name || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [location, setLocation] = useState(profile.location || "");
  const [areas, setAreas] = useState(
    profile.preferences?.availability?.service_areas?.join(", ") ||
      (profile.remoteAvailable === false ? "" : "Remote, Worldwide"),
  );
  const [sel, setSel] = useState<string[]>(profile.categories || []);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(profile.displayName || profile.name || "");
      setBio(profile.bio || "");
      setLocation(profile.location || "");
      setAreas(
        profile.preferences?.availability?.service_areas?.join(", ") ||
          (profile.remoteAvailable === false ? "" : "Remote, Worldwide"),
      );
      setSel(profile.categories || []);
    }
  }, [open, profile]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }

    const parsedAreas = areas
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const hasRemote = parsedAreas.some((a) => /remote|worldwide/i.test(a));

    setSaving(true);
    try {
      await creatorApi.updateProfile({
        display_name: name.trim(),
        bio: bio.trim(),
        location_text: location.trim(),
        categories: sel,
        remote_available:
          parsedAreas.length > 0 ? hasRemote || Boolean(profile.remoteAvailable) : false,
        preferences: {
          availability: {
            service_areas: parsedAreas,
          },
        },
      });
      toast.success("Profile saved successfully!");
      await refreshProfile();
      onSaved?.();
      onOpenChange(false);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Failed to save profile. Please try again.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Edit profile</SheetTitle>
          <SheetDescription>Update the essentials brands see first.</SheetDescription>
        </SheetHeader>
        <form className="grid gap-4 p-4" onSubmit={handleSubmit}>
          <Field label="Display Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Bio">
            <Textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} />
          </Field>
          <Field label="Categories">
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() =>
                    setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${sel.includes(c) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Primary location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </Field>
          <Field label="Available for (comma separated)">
            <Input
              value={areas}
              onChange={(e) => setAreas(e.target.value)}
              placeholder="e.g. Remote, Worldwide, Mumbai"
            />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

type PItem = WorkspacePortfolioItem;
export function EditPortfolioDialog({
  item,
  onClose,
  onSaved,
}: {
  item: PItem | null;
  onClose: () => void;
  onSaved?: (() => void) | undefined;
}) {
  const img = useImagePicker(
    item?.image ?? "",
    "IMAGE",
    undefined,
    "image/*,video/mp4,video/webm,video/quicktime",
  );
  const [title, setTitle] = useState(item?.title ?? "");
  const [brand, setBrand] = useState(item?.brand ?? "");
  const [formatTag, setFormatTag] = useState(item?.format ?? "Reel");
  const [date, setDate] = useState(item?.date ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(item?.title ?? "");
    setBrand(item?.brand ?? "");
    setFormatTag(item?.format ?? "Reel");
    setDate(item?.date ?? "");
  }, [item]);

  const handleSave = async () => {
    if (!item) return;
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (img.uploading) {
      toast.error("Wait for the media upload to finish");
      return;
    }
    const nextImage = img.src || item.image || "";
    if (nextImage.startsWith("blob:")) {
      toast.error("Media upload did not finish. Replace the file and try again.");
      return;
    }
    const isoDateMatch = /^\d{4}-\d{2}-\d{2}$/.test(date.trim());
    setSaving(true);
    try {
      await creatorApi.updatePortfolioItem(item.id, {
        title: title.trim(),
        brand_name: brand.trim(),
        format_tag: formatTag.trim() || "Reel",
        media_type: img.isVideo ? "VIDEO" : "REEL",
        ...(nextImage ? { image: nextImage, media_url: nextImage } : {}),
        ...(isoDateMatch ? { deliverable_date: date.trim() } : {}),
      });
      toast.success("Portfolio item updated!");
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail || "Could not save portfolio item. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {item && (
          <>
            <DialogHeader>
              <DialogTitle>Edit portfolio item</DialogTitle>
              <DialogDescription>Update showcase piece details.</DialogDescription>
            </DialogHeader>
            <div className="relative h-40 overflow-hidden rounded-md bg-muted">
              {img.isVideo ? (
                <video
                  src={img.src || item.image}
                  controls
                  className="h-full w-full object-cover"
                />
              ) : (
                <img src={img.src || item.image} alt="" className="h-full w-full object-cover" />
              )}
              <Button
                size="sm"
                variant="secondary"
                className="absolute bottom-2 right-2"
                onClick={img.pick}
                disabled={img.uploading}
              >
                <ImagePlus /> {img.uploading ? "Uploading..." : "Replace media"}
              </Button>
              {img.input}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label="Brand / client">
                <Input value={brand} onChange={(e) => setBrand(e.target.value)} />
              </Field>
              <Field label="Format">
                <Select value={formatTag} onValueChange={setFormatTag}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Reel", "Campaign", "Video", "Editorial", "UGC"].map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Date">
                <Input
                  type="date"
                  value={/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button disabled={saving || img.uploading} onClick={() => void handleSave()}>
                {saving ? "Saving..." : "Save item"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

type SItem = WorkspaceServiceItem;
export function EditServiceDialog({
  service,
  onClose,
  onSaved,
  onDeleted,
}: {
  service: SItem | null;
  onClose: () => void;
  onSaved?: (() => void) | undefined;
  onDeleted?: (() => void) | undefined;
}) {
  const [contact, setContact] = useState(() => Boolean(service?.isContactForPrice));
  const [name, setName] = useState(service?.name ?? "");
  const [deliverables, setDeliverables] = useState(service?.deliverables ?? "");
  const [turnaroundDays, setTurnaroundDays] = useState<number>(service?.turnaroundDays ?? 7);
  const [priceAmount, setPriceAmount] = useState<number>(service?.price?.amount ?? 500);
  const [currency, setCurrency] = useState<string>(
    service?.price?.currency ?? service?.currency ?? "INR",
  );
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!service) {
      setConfirmDelete(false);
      return;
    }
    setContact(Boolean(service.isContactForPrice));
    setName(service.name ?? "");
    setDeliverables(service.deliverables ?? "");
    setTurnaroundDays(service.turnaroundDays || 7);
    setPriceAmount(service.price?.amount ?? 500);
    setCurrency(service.price?.currency ?? service.currency ?? "INR");
  }, [service]);

  const handleSave = async () => {
    if (!service) return;
    if (!name.trim()) {
      toast.error("Service name is required");
      return;
    }
    if (!contact && (!Number.isFinite(priceAmount) || priceAmount <= 0)) {
      toast.error("Enter a valid starting price greater than 0, or enable Contact for price.");
      return;
    }
    const safeTurnaround = Math.max(1, Math.round(turnaroundDays || 7));

    setSaving(true);
    try {
      await creatorApi.updateService(service.id, {
        name: name.trim(),
        deliverables_spec: deliverables.trim() || "1 deliverable",
        turnaround_days: safeTurnaround,
        starting_price_cents: contact ? 0 : Math.round(priceAmount * 100),
        currency,
        is_contact_for_price: contact,
      });
      toast.success("Service updated successfully!");
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update service");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!service) return;
    setDeleting(true);
    try {
      await creatorApi.deleteService(service.id);
      toast.success("Service deleted");
      setConfirmDelete(false);
      onDeleted?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to delete service");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog
        open={!!service}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
      >
        <DialogContent>
          {service && (
            <>
              <DialogHeader>
                <DialogTitle>Edit service</DialogTitle>
                <DialogDescription>Set how brands see this offer.</DialogDescription>
              </DialogHeader>
              <Field label="Service name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Deliverables">
                <Textarea
                  rows={2}
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                />
              </Field>
              <Field label="Turnaround (days)">
                <Input
                  type="number"
                  min={1}
                  value={turnaroundDays}
                  onChange={(e) => setTurnaroundDays(Math.max(1, Number(e.target.value) || 1))}
                />
              </Field>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-bold">Contact for price</p>
                  <p className="text-xs text-muted-foreground">
                    Hide the price and invite brands to ask.
                  </p>
                </div>
                <Switch checked={contact} onCheckedChange={setContact} />
              </div>
              {!contact && (
                <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-3 sm:grid-cols-[1fr_120px]">
                  <Field label="Starting price">
                    <Input
                      type="number"
                      min={1}
                      value={priceAmount}
                      onChange={(e) => setPriceAmount(Number(e.target.value) || 0)}
                    />
                  </Field>
                  <Field label="Currency">
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              )}
              <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
                  disabled={saving || deleting}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="size-4" /> Delete service
                </Button>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving || deleting}
                    onClick={onClose}
                  >
                    Cancel
                  </Button>
                  <Button disabled={saving || deleting} onClick={() => void handleSave()}>
                    {saving ? "Saving..." : "Save service"}
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete service?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{service?.name}&rdquo;? Brands will no longer
              see this offer on your profile or media kit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              {deleting ? "Deleting..." : "Delete service"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ComposeDialog({
  open,
  onOpenChange,
  to,
  inquiryId,
  onSent,
}: Open & {
  to?: string | undefined;
  inquiryId?: string | undefined;
  onSent?: (() => void) | undefined;
}) {
  const { inquiries } = useCurrentCreator();
  const [selectedInquiryId, setSelectedInquiryId] = useState(inquiryId || "");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setSelectedInquiryId(inquiryId || inquiries[0]?.id || "");
  }, [inquiryId, inquiries, open]);

  const targetInquiryId = inquiryId || selectedInquiryId;
  const contactGuard = detectContactLeakage(text);

  const handleSend = async () => {
    if (!text.trim() || !targetInquiryId) return;
    if (contactGuard.isBlocked) {
      toast.error(contactGuard.reason);
      void reportFlaggedContactAttempt({
        portal: "CREATOR_HUB",
        threadId: targetInquiryId,
        counterpartyName: to || "Brand",
        rawText: text,
        violations: contactGuard.violations,
      });
      return;
    }
    setSending(true);
    try {
      await creatorApi.sendInquiryReply(targetInquiryId, { body: text.trim() });
      toast.success("Reply dispatched to brand!");
      setText("");
      onSent?.();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{to ? `Reply to ${to}` : "Reply to inquiry"}</DialogTitle>
          <DialogDescription>Direct communication with brand partners.</DialogDescription>
        </DialogHeader>
        {to && inquiryId ? (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Recipient: </span>
            <span className="font-bold text-foreground">{to}</span>
          </div>
        ) : inquiries.length > 0 ? (
          <Field label="Inquiry thread">
            <Select value={selectedInquiryId} onValueChange={setSelectedInquiryId}>
              <SelectTrigger>
                <SelectValue placeholder="Select an inquiry thread" />
              </SelectTrigger>
              <SelectContent>
                {inquiries.map((inq) => (
                  <SelectItem key={inq.id} value={inq.id}>
                    {inq.business} — {inq.campaign}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            No active brand inquiry threads yet. Brands can message you from your public profile or
            after you apply to a campaign.
          </p>
        )}
        {contactGuard.isBlocked && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-extrabold">Contact Sharing Blocked</p>
              <p className="text-[11px] opacity-90">{contactGuard.reason}</p>
            </div>
          </div>
        )}
        <Field label="Message">
          <Textarea
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a thoughtful message…"
          />
        </Field>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={sending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={!text.trim() || !targetInquiryId || sending || contactGuard.isBlocked}
            onClick={() => void handleSend()}
          >
            <Send /> {sending ? "Sending..." : "Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DomainDialog({
  open,
  onOpenChange,
  onConnected,
}: Open & { onConnected?: () => void }) {
  const [domain, setDomain] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const rows = [
    ["Apex (root)", "A", "@", "76.76.21.21"],
    ["Subdomain", "CNAME", "www", "sites.influencers.com"],
  ];

  const handleConnect = async () => {
    if (!domain.trim()) {
      toast.error("Please enter a valid domain name");
      return;
    }
    setSubmitting(true);
    try {
      await creatorApi.connectCustomDomain(domain.trim());
      toast.success(`Custom domain ${domain.trim()} registered! Please configure DNS records.`);
      onConnected?.();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to connect domain");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect your custom domain</DialogTitle>
          <DialogDescription>Add these records at your domain provider.</DialogDescription>
        </DialogHeader>
        <Field label="Your domain">
          <Input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="yourdomain.com"
          />
        </Field>
        <div className="min-w-0 overflow-x-auto rounded-md border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted">
              <tr>
                {["Record", "Type", "Name", "Value", ""].map((h) => (
                  <th key={h} className="px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[1]} className="border-t">
                  {r.map((c, i) => (
                    <td key={i} className="px-3 py-2 font-mono">
                      {c}
                    </td>
                  ))}
                  <td className="px-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Copy ${r[1]} value`}
                      onClick={() => {
                        void navigator.clipboard?.writeText(r[3] ?? "");
                        toast.success("Copied");
                      }}
                    >
                      <Copy />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter>
          <Button disabled={submitting} onClick={() => void handleConnect()}>
            {submitting ? "Verifying..." : "Verify domain"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EmptyState({
  title,
  text,
  description,
  cta,
  actionLabel,
  onCta,
  onAction,
}: {
  title: string;
  text?: string;
  description?: string;
  cta?: string;
  actionLabel?: string;
  onCta?: () => void;
  onAction?: () => void;
}) {
  const desc = description ?? text ?? "";
  const label = actionLabel ?? cta ?? "";
  const handler = onAction ?? onCta;
  return (
    <div className="creator-card grid place-items-center gap-3 p-10 text-center">
      <span className="relative grid size-20 place-items-center rounded-full bg-coral-soft">
        <Inbox className="size-8 text-coral" />
        <span className="absolute -right-1 -top-1 size-5 rounded-full bg-teal-soft" />
      </span>
      <h3 className="text-lg font-extrabold">{title}</h3>
      {desc ? <p className="max-w-sm text-sm text-muted-foreground">{desc}</p> : null}
      {label && handler ? (
        <Button onClick={handler}>
          <Plus />
          {label}
        </Button>
      ) : null}
    </div>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-square rounded-md" />
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2 p-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  );
}

export function DropZone({
  onFile,
  disabled = false,
}: {
  onFile: (f: File) => void;
  disabled?: boolean;
}) {
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (disabled) return;
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
      onClick={() => !disabled && ref.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          ref.current?.click();
        }
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label="Upload draft video or image"
      className={`grid min-h-36 cursor-pointer place-items-center rounded-md border-2 border-dashed p-4 text-center transition ${over ? "border-coral bg-coral-soft" : "bg-muted/50 hover:bg-muted"} ${disabled ? "opacity-60 pointer-events-none" : ""}`}
    >
      <span>
        <Upload className="mx-auto mb-2 text-coral" />
        <strong className="block text-sm">Drop your draft video or image</strong>
        <small className="text-muted-foreground">or click to browse</small>
      </span>
      <input
        ref={ref}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
    </div>
  );
}
