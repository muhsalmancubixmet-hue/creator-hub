import { useState } from "react";
import { Check, Copy, Loader2, Mail, MessageSquare, Send, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  generateCustomBrandPitch,
  type PitchTone,
  type GeneratedPitchSuite,
} from "@/lib/ai-pitch-generator";
import { aiServiceAdapter } from "@/lib/ai-service-adapter";
import { useCurrentCreator } from "@/lib/creator-profile-context";

interface AiPitchDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultBrandName?: string;
  defaultCategory?: string;
}

type PitchTabKey = "dm" | "email" | "quote";

function parseEmailPitch(raw: string, fallbackSubject: string): { subject: string; body: string } {
  const lines = raw.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIdx !== -1) {
    const firstLine = lines[firstNonEmptyIdx] ?? "";
    const match = firstLine.match(/^subject\s*:\s*(.+)$/i);
    if (match && match[1]) {
      const rest = lines
        .slice(firstNonEmptyIdx + 1)
        .join("\n")
        .trim();
      return {
        subject: match[1].trim(),
        body: rest || raw.trim(),
      };
    }
  }
  return { subject: fallbackSubject, body: raw.trim() };
}

export function AiPitchDrawer({
  open,
  onOpenChange,
  defaultBrandName = "",
  defaultCategory = "Fashion & Lifestyle",
}: AiPitchDrawerProps) {
  const { profile } = useCurrentCreator();
  const [brandName, setBrandName] = useState(defaultBrandName);
  const [category, setCategory] = useState(defaultCategory);
  const [platform, setPlatform] = useState("Instagram (Reel + Stories)");
  const [tone, setTone] = useState<PitchTone>("creative");
  const [activeTab, setActiveTab] = useState<PitchTabKey>("dm");
  const [generating, setGenerating] = useState(false);
  const [copiedTab, setCopiedTab] = useState<string | null>(null);

  const [pitches, setPitches] = useState<GeneratedPitchSuite>(() => ({
    dm: "",
    emailSubject: "",
    emailBody: "",
    rateQuote: "",
  }));

  const creatorName = profile.displayName || profile.name || "Creator";
  const creatorHandle = profile.handle || "@creator";
  const creatorNiche =
    profile.categories?.length > 0
      ? profile.categories.join(", ")
      : profile.category || "Lifestyle";

  const handleGenerate = async (targetTab: PitchTabKey = activeTab) => {
    const targetBrand = brandName.trim();
    if (!targetBrand) {
      toast.error("Please enter a brand name.");
      return;
    }

    const formatMap: Record<PitchTabKey, "DM" | "EMAIL" | "RATE_CARD"> = {
      dm: "DM",
      email: "EMAIL",
      quote: "RATE_CARD",
    };

    setGenerating(true);
    try {
      const res = await aiServiceAdapter.generateBrandPitch({
        brandName: targetBrand,
        industry: `${category} (${platform})`,
        creatorNiche,
        creatorHandle,
        format: formatMap[targetTab],
        tone,
      });

      const text = res.text.trim();
      if (!text) {
        throw new Error("Empty pitch response from server.");
      }

      setPitches((prev) => {
        if (targetTab === "dm") {
          return { ...prev, dm: text };
        }
        if (targetTab === "email") {
          const parsed = parseEmailPitch(
            text,
            `Collaboration Proposal: ${creatorName} x ${targetBrand} (${category})`,
          );
          return { ...prev, emailSubject: parsed.subject, emailBody: parsed.body };
        }
        return { ...prev, rateQuote: text };
      });

      toast.success(
        res.provider === "gemini"
          ? "AI pitch generated with Google Gemini!"
          : "Tailored pitch generated!",
      );
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 402) {
        toast.error(
          err?.response?.data?.detail || "Free AI quota reached! Upgrade to Pro Creator.",
        );
        return;
      }
      if (status === 429) {
        toast.error("Too many AI requests. Please wait a moment and try again.");
        return;
      }
      // Graceful offline fallback using creator's real profile data
      const fallback = generateCustomBrandPitch({
        creatorName,
        creatorHandle,
        creatorLocation: profile.location,
        creatorCategories: profile.categories,
        brandName: targetBrand,
        brandCategory: category,
        platform,
        tone,
      });
      setPitches((prev) => ({
        dm: targetTab === "dm" ? fallback.dm : prev.dm || fallback.dm,
        emailSubject:
          targetTab === "email"
            ? fallback.emailSubject
            : prev.emailSubject || fallback.emailSubject,
        emailBody:
          targetTab === "email" ? fallback.emailBody : prev.emailBody || fallback.emailBody,
        rateQuote:
          targetTab === "quote" ? fallback.rateQuote : prev.rateQuote || fallback.rateQuote,
      }));
      toast.info("AI server unreachable — generated an offline draft from your profile.");
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = (text: string, tabKey: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedTab(tabKey);
    toast.success("Pitch copied to clipboard!");
    setTimeout(() => setCopiedTab(null), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-coral">
            <Sparkles className="size-5" />
            <DialogTitle className="font-display text-xl font-extrabold text-foreground">
              AI Brand Pitch Studio
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Generate tailored collaboration pitches using your verified profile metrics and creative
            focus.
          </DialogDescription>
        </DialogHeader>

        {/* Configuration Row */}
        <div className="mt-2 space-y-3 rounded-xl border border-border/80 bg-muted/30 p-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-foreground">Target Brand Name</label>
              <Input
                placeholder="e.g. Nike, Blue Tokai, Airbnb"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-foreground">Brand Industry</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Food & Beverages">Food & Beverages</SelectItem>
                  <SelectItem value="Fashion & Lifestyle">Fashion & Lifestyle</SelectItem>
                  <SelectItem value="Tech & Apps">Tech & Apps</SelectItem>
                  <SelectItem value="Travel & Hospitality">Travel & Hospitality</SelectItem>
                  <SelectItem value="Beauty & Wellness">Beauty & Wellness</SelectItem>
                  <SelectItem value="Local & Retail Business">Local & Retail Business</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-foreground">Target Platforms</label>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Instagram (Reel + Stories)">
                    Instagram (Reel + Stories)
                  </SelectItem>
                  <SelectItem value="YouTube (Video / Shorts)">YouTube (Video / Shorts)</SelectItem>
                  <SelectItem value="LinkedIn & Professional">LinkedIn & Professional</SelectItem>
                  <SelectItem value="Multi-Platform Bundle">Multi-Platform Bundle</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-foreground">Tone of Voice</label>
              <Select value={tone} onValueChange={(v) => setTone(v as PitchTone)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="creative">Creative & Storytelling</SelectItem>
                  <SelectItem value="roi">ROI & Conversion Driven</SelectItem>
                  <SelectItem value="concise">Concise & Direct DM</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            size="sm"
            className="w-full gap-2 mt-2"
            disabled={generating}
            onClick={() => void handleGenerate(activeTab)}
          >
            {generating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" /> Generating Pitch...
              </>
            ) : (
              <>
                <Wand2 className="size-3.5" /> Generate Tailored Pitch
              </>
            )}
          </Button>
        </div>

        {/* Multi-Format Output Tabs */}
        <div className="mt-4">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as PitchTabKey)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="dm" className="gap-1 px-1.5 text-[11px] sm:px-3 sm:text-xs">
                <MessageSquare className="size-3.5" /> Social DM
              </TabsTrigger>
              <TabsTrigger value="email" className="gap-1 px-1.5 text-[11px] sm:px-3 sm:text-xs">
                <Mail className="size-3.5" /> Email Proposal
              </TabsTrigger>
              <TabsTrigger value="quote" className="gap-1 px-1.5 text-[11px] sm:px-3 sm:text-xs">
                <Send className="size-3.5" /> Rate Card
              </TabsTrigger>
            </TabsList>

            {/* Social DM Tab */}
            <TabsContent value="dm" className="space-y-2 pt-2">
              <div className="relative rounded-xl border border-border/80 bg-card p-3">
                {pitches.dm ? (
                  <>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap text-foreground font-mono">
                      {pitches.dm}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 gap-1.5 w-full text-xs font-bold"
                      onClick={() => copyToClipboard(pitches.dm, "dm")}
                    >
                      {copiedTab === "dm" ? (
                        <Check className="size-3 text-teal" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      {copiedTab === "dm" ? "Copied to Clipboard!" : "Copy DM Pitch"}
                    </Button>
                  </>
                ) : (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Enter a brand name above and click <strong>Generate Tailored Pitch</strong> to
                    draft your Social DM.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* Email Proposal Tab */}
            <TabsContent value="email" className="space-y-2 pt-2">
              <div className="rounded-xl border border-border/80 bg-card p-3 space-y-2">
                {pitches.emailBody ? (
                  <>
                    <div className="border-b border-border/60 pb-2">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">
                        Subject Line
                      </span>
                      <p className="text-xs font-bold text-foreground mt-0.5">
                        {pitches.emailSubject}
                      </p>
                    </div>
                    <div className="pt-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">
                        Email Body
                      </span>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground mt-1 font-mono">
                        {pitches.emailBody}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 gap-1.5 w-full text-xs font-bold"
                      onClick={() =>
                        copyToClipboard(
                          `Subject: ${pitches.emailSubject}\n\n${pitches.emailBody}`,
                          "email",
                        )
                      }
                    >
                      {copiedTab === "email" ? (
                        <Check className="size-3 text-teal" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      {copiedTab === "email" ? "Copied Full Email!" : "Copy Subject & Email Body"}
                    </Button>
                  </>
                ) : (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Enter a brand name above and click <strong>Generate Tailored Pitch</strong> to
                    draft your Email Proposal.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* Rate Quote Tab */}
            <TabsContent value="quote" className="space-y-2 pt-2">
              <div className="relative rounded-xl border border-border/80 bg-card p-3">
                {pitches.rateQuote ? (
                  <>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap text-foreground font-mono">
                      {pitches.rateQuote}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 gap-1.5 w-full text-xs font-bold"
                      onClick={() => copyToClipboard(pitches.rateQuote, "quote")}
                    >
                      {copiedTab === "quote" ? (
                        <Check className="size-3 text-teal" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      {copiedTab === "quote" ? "Copied Rate Card!" : "Copy Deliverables Quote"}
                    </Button>
                  </>
                ) : (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Enter a brand name above and click <strong>Generate Tailored Pitch</strong> to
                    draft your Rate Card Quote.
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
