import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  creatorApi,
  type CreatorWebsiteData,
  type SocialAccountItem,
  type SocialPlatformItem,
} from "@/lib/creator-api";
import { authService } from "@/lib/auth-service";
import { getMarketplaceUrl, getPublicDomain } from "@/lib/env";
import {
  ComposeDialog,
  DomainDialog,
  EditPortfolioDialog,
  EditProfileDrawer,
  EditServiceDialog,
  EmptyState,
  GridSkeleton,
  ListSkeleton,
  useImagePicker,
} from "@/components/workspace-extras";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  Grid3X3,
  Heart,
  HelpCircle,
  Home,
  ImagePlus,
  Instagram,
  KeyRound,
  Link2,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Upload,
  UserRound,
  Users,
  WandSparkles,
  Youtube,
  X,
  Zap,
} from "lucide-react";
import { useCreatorSubscription } from "@/lib/creator-subscription";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandTrustDialog } from "@/components/brand-trust-dialog";
import { SocialFeedManager } from "@/components/workspace/SocialFeedManager";
import { AiPitchDrawer } from "@/components/ai-pitch-drawer";
import { generateOpportunityPitch, type PitchTone } from "@/lib/ai-pitch-generator";
import { getBrandReputation } from "@/data/brand-trust-data";
import { useThemeMode } from "@/lib/theme";
import {
  Badge,
  FormSection,
  PageTop,
  SectionHead,
  StatCard,
  WorkspacePageSkeleton,
  nav,
  titles,
  type PageKey,
} from "@/components/workspace-shared";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  categories,
  currencies,
  distanceKm,
  formatMoney,
  formatRange,
  languages,
  levelLabel,
  placeLabel,
  searchPlaces,
  socialPlatforms,
  timezones,
  type Place,
} from "@/lib/platform-config";
import {
  CreatorProfileProvider,
  useCurrentCreator,
  CreatorAvatar,
  CreatorCover,
  resolveMediaUrl,
  type WorkspacePortfolioItem,
  type WorkspaceServiceItem,
  type WorkspaceOpportunityItem,
} from "@/lib/creator-profile-context";

const AnalyticsSection = lazy(() => import("@/components/workspace/AnalyticsSection"));
const InquiriesSection = lazy(() => import("@/components/workspace/InquiriesSection"));
const SubscriptionSection = lazy(() => import("@/components/workspace/SubscriptionSection"));
const LazyWorldMap = lazy(() =>
  import("@/components/world-map").then((m) => ({ default: m.WorldMap })),
);

export function CreatorWorkspace({
  page = "dashboard",
  children,
  applyCampaignId,
}: {
  page?: PageKey;
  children?: ReactNode;
  applyCampaignId?: string;
}) {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(() =>
    typeof window !== "undefined" ? authService.isAuthenticated() : false,
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const isSigned = authService.isAuthenticated();
      if (!isSigned) {
        authService.clearSession();
        void navigate({ to: "/login", replace: true });
      } else {
        setAuthed(true);
      }
    }
  }, [navigate]);

  if (!authed) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <span
          className="size-8 animate-spin rounded-full border-2 border-coral border-t-transparent"
          aria-label="Loading"
        />
      </div>
    );
  }
  return (
    <CreatorProfileProvider>
      <CreatorWorkspaceLayout page={page} {...(applyCampaignId ? { applyCampaignId } : {})}>
        {children}
      </CreatorWorkspaceLayout>
    </CreatorProfileProvider>
  );
}

function CreatorWorkspaceLayout({
  page,
  children,
  applyCampaignId,
}: {
  page: PageKey;
  children?: ReactNode;
  applyCampaignId?: string;
}) {
  const { error, refreshProfile } = useCurrentCreator();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <CreatorSidebar />
      <div className="min-w-0 lg:pl-[248px]">
        <CreatorHeader
          page={page}
          onMenu={() => setMobileOpen(true)}
          onSearch={() => setSearchOpen(true)}
          onNotices={() => setNoticeOpen(true)}
        />
        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          {error && (
            <div className="mb-5 creator-card border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refreshProfile()}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className="size-3.5" /> Retry
              </Button>
            </div>
          )}
          {page === "dashboard" && <Dashboard />}
          {page === "profile" && <ProfilePage />}
          {page === "social" && <SocialPage />}
          {page === "portfolio" && <PortfolioPage />}
          {page === "services" && <ServicesPage />}
          {page === "website" && <WebsitePage />}
          {page === "media-kit" && <MediaKitPage />}
          {page === "opportunities" && (
            <OpportunitiesPage {...(applyCampaignId ? { initialApplyId: applyCampaignId } : {})} />
          )}
          {page === "inquiries" && (
            <Suspense fallback={<WorkspacePageSkeleton />}>
              <InquiriesSection />
            </Suspense>
          )}
          {page === "analytics" && (
            <Suspense fallback={<WorkspacePageSkeleton />}>
              <AnalyticsSection />
            </Suspense>
          )}
          {page === "subscription" && (
            <Suspense fallback={<WorkspacePageSkeleton />}>
              <SubscriptionSection />
            </Suspense>
          )}
          {page === "settings" && <SettingsPage />}
          {page === "collab" && children}
        </main>
      </div>
      <MobileNavigation onMore={() => setMobileOpen(true)} />
      <NavSheet open={mobileOpen} onOpenChange={setMobileOpen} />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <NotificationsSheet open={noticeOpen} onOpenChange={setNoticeOpen} />
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Influencers.com dashboard">
      <span className="grid size-8 place-items-center rounded-md bg-coral text-primary-foreground">
        <Sparkles className="size-4" />
      </span>
      <span className="text-[15px] font-extrabold">
        Influencers<span className="text-coral">.</span>com
      </span>
    </Link>
  );
}
function CreatorSidebar() {
  const { profile, loading, opportunities, inquiries } = useCurrentCreator();
  const { isPro } = useCreatorSubscription();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const oppBadge = opportunities.length > 0 ? String(opportunities.length) : undefined;
  const unreadInquiries = inquiries.filter(
    (i) => !i.is_read || (i.unread_count !== undefined && i.unread_count > 0),
  ).length;
  const inqBadge = unreadInquiries > 0 ? String(unreadInquiries) : undefined;
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex lg:flex-col">
      <div className="px-6 py-7">
        <Brand />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {nav.map((n) => {
          const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
          const Icon = n.icon;
          const badge =
            n.key === "opportunities" ? oppBadge : n.key === "inquiries" ? inqBadge : undefined;
          const dynamicHint =
            n.key === "profile"
              ? !loading && profile.completion < 80
                ? "Action needed"
                : undefined
              : n.key === "subscription"
                ? isPro
                  ? "Pro"
                  : n.hint
                : n.hint;
          return (
            <Link
              key={n.to}
              to={n.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-md px-3 text-[13px] font-semibold transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className={cn("size-[18px]", active && "text-sidebar-primary")} />
              <span>{n.label}</span>
              {dynamicHint && (
                <span
                  title={
                    n.key === "profile"
                      ? "Complete your Bio, Categories and Locations"
                      : isPro
                        ? "Pro Creator plan active"
                        : "Unlock unlimited Google Gemini AI"
                  }
                  className={cn(
                    "ml-auto rounded-full px-2 py-0.5 text-[9px] font-extrabold",
                    n.key === "subscription" && isPro
                      ? "bg-teal/20 text-teal"
                      : "animate-pulse bg-coral/20 text-coral",
                  )}
                >
                  {dynamicHint}
                </span>
              )}
              {badge && (
                <span className="ml-auto rounded-full bg-sidebar-primary px-2 py-0.5 text-[10px] text-sidebar-primary-foreground">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-4">
        <Link
          to="/profile"
          className="flex items-center gap-3 rounded-md bg-sidebar-accent/60 p-2.5 transition-colors hover:bg-sidebar-accent"
        >
          <CreatorAvatar
            src={profile.photo}
            name={profile.name}
            className="size-9 shrink-0 rounded-md object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-sidebar-accent-foreground">
              {profile.name}
            </p>
            <p className="truncate text-[10px] text-sidebar-foreground/55">
              {profile.handle || "Creator"}
            </p>
          </div>
          <ChevronRight className="ml-auto size-4 shrink-0 text-sidebar-foreground/50" />
        </Link>
      </div>
    </aside>
  );
}
function CreatorHeader({
  page,
  onMenu,
  onSearch,
  onNotices,
}: {
  page: PageKey;
  onMenu: () => void;
  onSearch: () => void;
  onNotices: () => void;
}) {
  const { isDark, toggleTheme } = useThemeMode();
  const { notifications } = useCurrentCreator();
  const unreadCount = notifications.filter((n) => n.unread).length;
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-xl">
      <div className="grid h-[72px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <Button
          className="lg:hidden"
          variant="ghost"
          size="icon"
          onClick={onMenu}
          aria-label="Open navigation"
        >
          <Menu />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold sm:text-lg">{titles[page].title}</h1>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {titles[page].subtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <Button
            variant="outline"
            className="hidden w-48 justify-start text-muted-foreground xl:flex"
            onClick={onSearch}
          >
            <Search /> Search <kbd className="ml-auto text-[10px]">⌘K</kbd>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSearch}
            className="xl:hidden"
            aria-label="Search"
          >
            <Search />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark studio mode"}
            title={isDark ? "Light Editorial Mode" : "Dark Studio Mode"}
          >
            {isDark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={onNotices}
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
          >
            <Bell />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-coral ring-2 ring-background" />
            )}
          </Button>
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
function ProfileMenu() {
  const { profile, website } = useCurrentCreator();
  const navigate = useNavigate();
  const cleanHandle = (profile.handle || "creator").replace(/^@/, "");

  const handleOpenPublic = () => {
    void authService.openMarketplaceWithSSO(`/creator/${cleanHandle}`);
  };

  const handleOpenWebsite = () => {
    const siteSlug = (website?.subdomain || cleanHandle || "creator")
      .replace(/^@/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    window.open(getPortfolioOpenUrl(siteSlug), "_blank", "noopener,noreferrer");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 px-1.5">
          <CreatorAvatar
            src={profile.photo}
            name={profile.name}
            className="size-8 rounded-md object-cover"
          />
          <ChevronDown className="hidden size-3 sm:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="truncate font-bold">{profile.name}</p>
          <p className="truncate font-normal text-muted-foreground">{profile.handle}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={handleOpenPublic}>
          <Eye />
          View Public Profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleOpenWebsite}>
          <ExternalLink />
          View Website
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings />
            Account Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void authService.logout().finally(() => {
              toast("Signed out");
              void navigate({ to: "/login", replace: true });
            });
          }}
        >
          <ChevronLeft />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
function MobileNavigation({ onMore }: { onMore: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const links = nav.slice(0, 4);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden">
      {links.map((n) => {
        const Icon = n.icon;
        const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
        return (
          <Link
            key={n.to}
            to={n.to}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 py-1 text-[10px] font-semibold",
              active ? "text-coral" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            <span className="block max-w-full truncate">{n.label.replace("My ", "")}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        aria-label="Open more navigation options"
        className="flex min-w-0 flex-col items-center gap-1 py-1 text-[10px] font-semibold text-muted-foreground"
      >
        <MoreHorizontal className="size-5" />
        More
      </button>
    </nav>
  );
}
function NavSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[88vw] max-w-sm p-0 overflow-y-auto">
        <SheetHeader className="border-b p-5 text-left">
          <SheetTitle>
            <Brand />
          </SheetTitle>
          <SheetDescription>Creator workspace</SheetDescription>
        </SheetHeader>
        <nav className="grid grid-cols-2 gap-2 p-4">
          {nav.map((n) => {
            const Icon = n.icon;
            const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to}
                aria-current={active ? "page" : undefined}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "flex min-h-20 flex-col justify-between rounded-md border bg-card p-3 text-xs font-bold",
                  active && "border-coral/40 bg-coral-soft/40",
                )}
              >
                <Icon className="size-5 text-coral" />
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { opportunities, services, inquiries } = useCurrentCreator();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const navResults = nav.filter((n) => n.label.toLowerCase().includes(query));
  const oppResults = query
    ? opportunities
        .filter(
          (o) =>
            o.name.toLowerCase().includes(query) ||
            o.business.toLowerCase().includes(query) ||
            o.category.toLowerCase().includes(query),
        )
        .slice(0, 4)
    : [];
  const svcResults = query
    ? services
        .filter(
          (s) =>
            s.name.toLowerCase().includes(query) || s.description.toLowerCase().includes(query),
        )
        .slice(0, 4)
    : [];
  const inqResults = query
    ? inquiries
        .filter(
          (i) =>
            i.business.toLowerCase().includes(query) || i.campaign.toLowerCase().includes(query),
        )
        .slice(0, 4)
    : [];

  const totalResults =
    navResults.length + oppResults.length + svcResults.length + inqResults.length;

  const closeAndReset = () => {
    setQ("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQ("");
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[calc(100%-2rem)] max-h-[80dvh] flex flex-col top-[15%] translate-y-0 p-0 sm:max-w-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Search workspace</DialogTitle>
          <DialogDescription>Find pages, opportunities, services and inquiries.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="size-5 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search pages, campaigns, services, inquiries…"
            className="h-14 border-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          {totalResults === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              No matching results for &ldquo;{q.trim()}&rdquo;.
            </div>
          ) : (
            <>
              {navResults.length > 0 && (
                <div>
                  {query && (
                    <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      Pages
                    </p>
                  )}
                  {navResults.map((n) => {
                    const Icon = n.icon;
                    return (
                      <Link
                        key={n.to}
                        to={n.to}
                        onClick={closeAndReset}
                        className="flex items-center gap-3 rounded-md p-3 text-sm font-semibold hover:bg-muted"
                      >
                        <Icon className="size-4 text-coral" />
                        {n.label}
                        <ArrowRight className="ml-auto size-4 text-muted-foreground" />
                      </Link>
                    );
                  })}
                </div>
              )}
              {oppResults.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                    Opportunities
                  </p>
                  {oppResults.map((o) => (
                    <Link
                      key={o.id}
                      to="/campaigns/$campaignId/apply"
                      params={{ campaignId: o.id }}
                      onClick={closeAndReset}
                      className="flex items-center gap-3 rounded-md p-3 text-sm font-semibold hover:bg-muted"
                    >
                      <Sparkles className="size-4 text-coral shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate">{o.name}</p>
                        <p className="truncate text-[11px] font-normal text-muted-foreground">
                          {o.business} · {o.category}
                        </p>
                      </div>
                      <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              )}
              {svcResults.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                    Services
                  </p>
                  {svcResults.map((s) => (
                    <Link
                      key={s.id}
                      to="/services"
                      onClick={closeAndReset}
                      className="flex items-center gap-3 rounded-md p-3 text-sm font-semibold hover:bg-muted"
                    >
                      <BriefcaseBusiness className="size-4 text-teal shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate">{s.name}</p>
                        <p className="truncate text-[11px] font-normal text-muted-foreground">
                          {s.deliverables}
                        </p>
                      </div>
                      <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              )}
              {inqResults.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                    Inquiries
                  </p>
                  {inqResults.map((i) => (
                    <Link
                      key={i.id}
                      to="/inquiries"
                      search={{ inquiry: i.id }}
                      onClick={closeAndReset}
                      className="flex items-center gap-3 rounded-md p-3 text-sm font-semibold hover:bg-muted"
                    >
                      <Mail className="size-4 text-coral shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate">{i.business}</p>
                        <p className="truncate text-[11px] font-normal text-muted-foreground">
                          {i.campaign}
                        </p>
                      </div>
                      <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
function NotificationsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const {
    notifications,
    notificationsLoading,
    notificationsError,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCurrentCreator();

  useEffect(() => {
    if (open) {
      void refreshNotifications();
    }
  }, [open, refreshNotifications]);

  const hasUnread = notifications.some((n) => n.unread);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <div className="flex items-center justify-between gap-2 pr-6">
            <SheetTitle>Notifications</SheetTitle>
            {hasUnread && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs font-bold text-coral hover:text-coral"
                onClick={() => void markAllNotificationsRead()}
              >
                Mark all as read
              </Button>
            )}
          </div>
          <SheetDescription>What’s happening across your creator business.</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-2">
          {notificationsLoading && notifications.length === 0 ? (
            <ListSkeleton rows={4} />
          ) : notificationsError && notifications.length === 0 ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-center space-y-2">
              <p className="text-xs font-semibold text-destructive">{notificationsError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refreshNotifications()}
              >
                <RefreshCw className="size-3.5" /> Retry
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center text-xs text-muted-foreground">
              No notifications yet. You are all caught up.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                type="button"
                key={n.id}
                onClick={() => void markNotificationRead(n.id)}
                className={cn(
                  "w-full rounded-md border p-4 text-left transition-colors hover:bg-muted",
                  n.unread && "border-coral/30 bg-coral-soft/50",
                )}
              >
                <div className="flex gap-3">
                  <span
                    className={cn(
                      "mt-1 size-2 shrink-0 rounded-full",
                      n.unread ? "bg-coral" : "bg-muted-foreground/30",
                    )}
                  />
                  <div>
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{n.text}</p>
                    <p className="mt-2 text-[10px] font-bold uppercase text-muted-foreground">
                      {n.time}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ProfileCompletion() {
  const { profile, portfolio, services } = useCurrentCreator();
  const hasProfilePhoto = Boolean(profile.photo);
  const hasBioAndCategory = Boolean(profile.bio?.trim()) && (profile.categories?.length || 0) > 0;
  const hasPortfolio = portfolio.length > 0;
  const hasService = services.length > 0;
  const isComplete = profile.completion >= 100;

  const checklist = [
    { label: "Photo & Bio", done: hasProfilePhoto && hasBioAndCategory, to: "/profile" as const },
    { label: "Portfolio Work", done: hasPortfolio, to: "/portfolio" as const },
    { label: "Service Package", done: hasService, to: "/services" as const },
    { label: "Media Kit Ready", done: profile.completion >= 60, to: "/media-kit" as const },
  ];

  return (
    <div className="creator-card relative overflow-hidden bg-primary p-5 text-primary-foreground sm:p-6">
      <div className="absolute inset-y-0 right-0 w-1/3 subtle-grid opacity-20" />
      <div className="relative grid gap-5 lg:grid-cols-[1.2fr_auto] lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="coral">
              <Sparkles className="size-3" />
              CREATOR LAUNCHPAD
            </Badge>
            <span className="text-xs text-primary-foreground/70 font-semibold">
              {isComplete ? "Profile 100% ready" : `Profile ${profile.completion}% complete`}
            </span>
          </div>
          <h2 className="mt-3 max-w-xl font-display text-2xl leading-tight sm:text-3xl">
            {isComplete
              ? "Your studio profile is 100% ready for brand partnerships."
              : "Your next brand deal starts with a high-converting studio profile."}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {checklist.map((step) => (
              <Link
                key={step.label}
                to={step.to}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition",
                  step.done
                    ? "border-teal/40 bg-teal/20 text-teal-soft"
                    : "border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground/85 hover:bg-primary-foreground/20",
                )}
              >
                {step.done ? (
                  <Check className="size-3 text-teal" />
                ) : (
                  <span className="size-1.5 rounded-full bg-coral" />
                )}
                {step.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="min-w-52 rounded-xl bg-primary-foreground/10 p-4 backdrop-blur-xs border border-primary-foreground/15">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-primary-foreground/80">Readiness Score</span>
            <strong className={cn("font-extrabold", isComplete ? "text-teal" : "text-coral")}>
              {profile.completion}%
            </strong>
          </div>
          <Progress value={profile.completion} className="mb-3 h-2 bg-primary-foreground/15" />
          <Button
            asChild
            className="w-full bg-coral text-primary-foreground hover:bg-coral/90 font-bold"
          >
            <Link to={isComplete ? "/media-kit" : "/profile"}>
              {isComplete ? "View Media Kit" : "Complete profile"} <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const {
    profile,
    loading,
    website,
    socialAccounts,
    opportunities,
    opportunitiesLoading,
    inquiries,
    inquiriesLoading,
  } = useCurrentCreator();
  const [pitchStudioOpen, setPitchStudioOpen] = useState(false);

  if (loading && !profile.id) {
    return <WorkspacePageSkeleton />;
  }

  const firstName = (profile.name || "Creator").split(" ")[0];
  const requestsCount = inquiries.length;

  const cleanHandle = (profile.handle || "creator").replace(/^@/, "");
  const marketplaceBase = getMarketplaceUrl();
  const rawPublicUrl =
    profile.profileUrl ||
    (marketplaceBase ? `${marketplaceBase}/creator/${cleanHandle}` : `/creator/${cleanHandle}`);
  const publicProfileUrl = rawPublicUrl.startsWith("http")
    ? rawPublicUrl
    : typeof window !== "undefined"
      ? `${window.location.origin}${rawPublicUrl.startsWith("/") ? "" : "/"}${rawPublicUrl}`
      : rawPublicUrl;

  const websiteVisitors = website?.visitors_count ?? 0;
  const totalSocialFollowers = socialAccounts.reduce(
    (sum, acc) => sum + (acc.followers_count || 0),
    0,
  );

  const dynamicStats = [
    {
      label: "Profile views",
      value: (profile.views_count ?? 0).toLocaleString(),
      change: "Live tracking active",
      series: [6, 8, 7, 10, 9, 12, Math.max(14, profile.views_count ?? 0)],
    },
    {
      label: "Website visitors",
      value: websiteVisitors.toLocaleString(),
      change: website?.is_published ? "Website live" : "Publish Website to track",
      series: [4, 6, 5, 7, 6, 8, Math.max(9, websiteVisitors)],
    },
    {
      label: "Social followers",
      value: formatFollowers(totalSocialFollowers),
      change:
        socialAccounts.length > 0
          ? `${socialAccounts.length} connected`
          : "Connect socials to sync",
      series: [10, 12, 11, 13, 14, 15, Math.max(16, socialAccounts.length * 4)],
    },
    {
      label: "Collab requests",
      value: String(requestsCount),
      change: requestsCount > 0 ? `${requestsCount} active threads` : "Share media kit to start",
      series: [2, 4, 3, 5, 4, 6, Math.max(6, requestsCount * 5)],
    },
  ];

  const handleShareMediaKit = () => {
    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(publicProfileUrl)
        .then(() => toast.success("Media kit share link copied!"))
        .catch(() => toast.info(`Share link: ${publicProfileUrl}`));
    } else {
      toast.info(`Share link: ${publicProfileUrl}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Greeting + Quick Actions Dock */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid gap-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-coral">
            CREATOR STUDIO
          </p>
          <h2 className="font-display text-3xl sm:text-4xl">Welcome back, {firstName}.</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 font-bold text-xs border-coral/40 text-coral hover:bg-coral-soft/50"
            onClick={() => setPitchStudioOpen(true)}
          >
            <Sparkles className="size-3.5" /> AI Pitch Studio
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 font-bold text-xs"
            onClick={handleShareMediaKit}
          >
            <Share2 className="size-3.5 text-teal" /> Share Media Kit
          </Button>
          <Button size="sm" variant="outline" asChild className="gap-1.5 font-bold text-xs">
            <Link to="/subscription">
              <Zap className="size-3.5 text-amber-500" /> Plans & Pro AI
            </Link>
          </Button>
        </div>
      </div>

      <ProfileCompletion />

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 xl:grid-cols-4">
        {dynamicStats.map((s, i) => (
          <StatCard key={s.label} s={s} index={i} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
        <WebsitePrompt />
        <ProfilePreview />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div>
          <SectionHead
            eyebrow="FRESH MATCHES"
            title="Made for your audience"
            action={
              <Button variant="ghost" asChild>
                <Link to="/opportunities">
                  View all <ArrowRight />
                </Link>
              </Button>
            }
          />
          {opportunitiesLoading && opportunities.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-56 rounded-2xl" />
              <Skeleton className="h-56 rounded-2xl" />
            </div>
          ) : opportunities.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {opportunities.slice(0, 2).map((o) => (
                <CampaignCard
                  key={o.id}
                  item={o}
                  onApply={() =>
                    void navigate({
                      to: "/campaigns/$campaignId/apply",
                      params: { campaignId: o.id },
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="creator-card p-6 text-center">
              <p className="text-sm font-semibold text-muted-foreground">
                No open opportunities currently match your profile. Check back soon or explore the
                marketplace.
              </p>
              <Button variant="outline" size="sm" asChild className="mt-4">
                <Link to="/opportunities">
                  Explore Marketplace <ArrowRight />
                </Link>
              </Button>
            </div>
          )}
        </div>
        <div>
          <SectionHead
            eyebrow="LATEST"
            title="Recent inquiries"
            action={
              <Button variant="ghost" asChild>
                <Link to="/inquiries">
                  Inbox <ArrowRight />
                </Link>
              </Button>
            }
          />
          {inquiriesLoading && inquiries.length === 0 ? (
            <div className="creator-card">
              <ListSkeleton rows={3} />
            </div>
          ) : inquiries.length > 0 ? (
            <div className="creator-card divide-y">
              {inquiries.slice(0, 3).map((i) => (
                <Link
                  key={i.id}
                  to="/inquiries"
                  search={{ inquiry: i.id }}
                  className="flex gap-3 p-4 hover:bg-muted/40 transition-colors"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-teal-soft text-xs font-black text-teal">
                    {i.business.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{i.business}</p>
                    <p className="truncate text-xs text-muted-foreground">{i.campaign}</p>
                  </div>
                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                    {i.date.split(",")[0]}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="creator-card p-6 text-center">
              <p className="text-sm font-semibold text-muted-foreground">
                No brand inquiries yet. Complete your profile and share your media kit to receive
                brand pitches.
              </p>
              <Button variant="outline" size="sm" asChild className="mt-4">
                <Link to="/profile">
                  Complete Profile <ArrowRight />
                </Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      <AiPitchDrawer open={pitchStudioOpen} onOpenChange={setPitchStudioOpen} />
    </div>
  );
}
function getPortfolioOpenUrl(subdomain: string): string {
  const cleanSub = (subdomain || "creator").replace(/^@/, "").toLowerCase();
  const publicDomain = getPublicDomain();
  const marketplaceBase = getMarketplaceUrl();

  if (
    publicDomain &&
    marketplaceBase &&
    !marketplaceBase.includes("localhost") &&
    !marketplaceBase.includes("127.0.0.1")
  ) {
    return `https://${cleanSub}.${publicDomain}`;
  }
  return `${marketplaceBase}/site/${cleanSub}`;
}

function WebsitePrompt() {
  const { profile, website } = useCurrentCreator();
  const site = website;

  const isLive = Boolean(
    site
      ? site.is_published && site.status !== "DRAFT" && site.status !== "SUSPENDED"
      : profile.websiteStatus === "published",
  );
  const cleanHandle = (site?.subdomain || profile.handle || profile.name || "creator")
    .replace(/^@/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const publicDomain = getPublicDomain();
  const displayDomain = `${cleanHandle}.${publicDomain}`;
  const liveTargetUrl = getPortfolioOpenUrl(cleanHandle);

  const handleOpenWebsite = () => {
    window.open(liveTargetUrl, "_blank", "noopener,noreferrer");
  };

  if (isLive) {
    return (
      <div className="creator-card relative min-h-[300px] overflow-hidden bg-teal-soft/60 border border-teal/20 p-6 sm:p-8 flex flex-col justify-between">
        <div className="absolute right-[-4%] top-[-20%] size-64 rotate-12 rounded-full border-[34px] border-teal/10 pointer-events-none" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">
              <Globe2 className="size-3" />
              YOUR SPACE, YOUR STORY
            </Badge>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              WEBSITE IS LIVE
            </span>
          </div>
          <h2 className="mt-4 max-w-lg font-display text-3xl sm:text-4xl">
            Your influencer website is live
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            Your portfolio, bio, social media stats, and booking services are live for brand
            partners at:
          </p>
          <div className="mt-3 flex w-fit max-w-full items-center gap-2 rounded-lg bg-card/80 px-3 py-1.5 border text-xs font-mono font-medium shadow-sm">
            <Globe2 className="size-3.5 shrink-0 text-teal" />
            <span className="min-w-0 truncate font-bold text-foreground">{displayDomain}</span>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            onClick={handleOpenWebsite}
            className="bg-teal hover:bg-teal/90 text-primary-foreground gap-2"
          >
            <ExternalLink className="size-4" /> View Website
          </Button>
          <Button variant="outline" asChild className="gap-2">
            <Link to="/website">
              <Pencil className="size-4" /> Manage Website
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="creator-card relative min-h-[300px] overflow-hidden bg-coral-soft p-6 sm:p-8">
      <div className="absolute right-[-4%] top-[-20%] size-64 rotate-12 rounded-full border-[34px] border-coral/10" />
      <Badge tone="coral">
        <Globe2 className="size-3" />
        YOUR SPACE, YOUR STORY
      </Badge>
      <h2 className="mt-5 max-w-lg font-display text-3xl sm:text-4xl">
        Create your professional influencer website
      </h2>
      <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
        Turn your profile, portfolio, social media, and services into a professional website.
      </p>
      <Button asChild className="mt-6">
        <Link to="/website">
          Create My Website <ArrowRight className="size-4" />
        </Link>
      </Button>
    </div>
  );
}
function ProfilePreview({ locationOverride }: { locationOverride?: string } = {}) {
  const { profile } = useCurrentCreator();
  return (
    <div className="creator-card overflow-hidden">
      <div className="relative h-28">
        <CreatorCover src={profile.cover} />
        <span className="absolute inset-0 bg-primary/20" />
      </div>
      <div className="relative px-5 pb-5">
        <CreatorAvatar
          src={profile.photo}
          name={profile.name}
          className="-mt-10 size-20 rounded-md border-4 border-card object-cover"
          fallbackClassName="text-xl font-black"
        />
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex min-w-0 items-center gap-1 text-lg font-extrabold">
              <span className="truncate">{profile.name}</span>
              {profile.verified && (
                <BadgeCheck className="size-4 shrink-0 text-teal" aria-label="Verified creator" />
              )}
            </h3>
            <p className="truncate text-xs text-muted-foreground">{profile.category}</p>
          </div>
          {profile.verified ? (
            <Badge tone="teal">VERIFIED</Badge>
          ) : (
            <Badge tone="neutral">UNVERIFIED</Badge>
          )}
        </div>
        <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3" />
          {locationOverride || profile.location || "Remote / Worldwide"}
        </p>
        <div className="mt-5 flex items-center gap-2">
          <Button className="flex-1" asChild>
            <Link to="/profile">View Profile</Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Copy public profile link"
            onClick={() => {
              const rawUrl = profile.profileUrl || "/profile";
              const fullUrl = rawUrl.startsWith("http")
                ? rawUrl
                : `${window.location.origin}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
              if (navigator?.clipboard?.writeText) {
                void navigator.clipboard.writeText(fullUrl);
                toast.success("Public link copied");
              } else {
                toast.info(fullUrl);
              }
            }}
          >
            <Link2 />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-2 text-xs font-bold">
      <span>{label}</span>
      {children}
    </label>
  );
}

function ProfilePage() {
  const { profile, loading, refreshProfile, updateProfileState } = useCurrentCreator();
  const [edit, setEdit] = useState(false);
  const avatar = useImagePicker(profile.photo || "", "AVATAR", (url) => {
    updateProfileState({ photo: url });
    void creatorApi.updateProfile({ photo_url: url }).catch(() => {
      toast.error("Avatar uploaded, but could not link to profile. Click Save Changes to retry.");
    });
  });
  const cover = useImagePicker(profile.cover || "", "COVER", (url) => {
    updateProfileState({ cover: url });
    void creatorApi.updateProfile({ cover_url: url }).catch(() => {
      toast.error("Cover uploaded, but could not link to profile. Click Save Changes to retry.");
    });
  });
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const lastSyncedProfileIdRef = useRef<string>("");

  const [displayName, setDisplayName] = useState(profile.displayName || profile.name);
  const [fullName, setFullName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio);
  const [about, setAbout] = useState(profile.about);
  const [locationText, setLocationText] = useState(profile.location);
  const [currentLocationText, setCurrentLocationText] = useState(profile.currentLocation);
  const [remoteAvailable, setRemoteAvailable] = useState(profile.remoteAvailable);
  const [travelAvailable, setTravelAvailable] = useState(profile.travelAvailable);
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    profile.preferences?.availability?.service_areas || [],
  );
  const [creatorType, setCreatorType] = useState(
    profile.preferences?.professional?.creator_type || profile.creatorType || "Content Creator",
  );
  const [experience, setExperience] = useState(profile.preferences?.professional?.experience || "");
  const [previousCollabs, setPreviousCollabs] = useState(
    profile.preferences?.professional?.previous_collaborations || "",
  );
  const [achievements, setAchievements] = useState(
    profile.preferences?.professional?.achievements || "",
  );
  const [currency, setCurrency] = useState(profile.currency || "INR");
  const [categoriesList, setCategoriesList] = useState<string[]>(profile.categories || []);
  const [languagesText, setLanguagesText] = useState<string>(
    profile.languageCodes?.map((c) => languages.find((l) => l.code === c)?.name ?? c).join(", ") ||
      "English",
  );

  useEffect(() => {
    if (!profile.id) return;
    if (isDirty && lastSyncedProfileIdRef.current === profile.id) return;
    lastSyncedProfileIdRef.current = profile.id;
    setDisplayName(profile.displayName || profile.name);
    setFullName(profile.name);
    setBio(profile.bio);
    setAbout(profile.about);
    setLocationText(profile.location);
    setCurrentLocationText(profile.currentLocation);
    setRemoteAvailable(profile.remoteAvailable);
    setTravelAvailable(profile.travelAvailable);
    setServiceAreas(profile.preferences?.availability?.service_areas || []);
    setCreatorType(
      profile.preferences?.professional?.creator_type || profile.creatorType || "Content Creator",
    );
    setExperience(profile.preferences?.professional?.experience || "");
    setPreviousCollabs(profile.preferences?.professional?.previous_collaborations || "");
    setAchievements(profile.preferences?.professional?.achievements || "");
    if (profile.currency) setCurrency(profile.currency);
    if (profile.categories) setCategoriesList(profile.categories);
    if (profile.languageCodes && profile.languageCodes.length > 0) {
      setLanguagesText(
        profile.languageCodes.map((c) => languages.find((l) => l.code === c)?.name ?? c).join(", "),
      );
    }
    setIsDirty(false);
  }, [profile, isDirty]);

  if (loading && !profile.id) {
    return <WorkspacePageSkeleton />;
  }

  const markDirty = <T,>(setter: (val: T) => void) => (val: T) => {
    setIsDirty(true);
    setter(val);
  };

  const handleSaveProfileDirect = async () => {
    if (!fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    if (!displayName.trim()) {
      toast.error("Display name is required.");
      return;
    }
    if (bio.length > 500) {
      toast.error("Bio must be 500 characters or fewer.");
      return;
    }
    setSaving(true);
    try {
      await creatorApi.updateProfile({
        name: fullName.trim(),
        display_name: displayName.trim(),
        bio: bio.trim(),
        about: about.trim(),
        location_text: locationText,
        ...(currentLocationText.trim() ? { current_location: currentLocationText.trim() } : {}),
        remote_available: remoteAvailable,
        travel_available: travelAvailable,
        currency,
        categories: categoriesList,
        languages: languagesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferences: {
          professional: {
            creator_type: creatorType.trim(),
            experience: experience.trim(),
            previous_collaborations: previousCollabs.trim(),
            achievements: achievements.trim(),
          },
          availability: {
            service_areas: serviceAreas,
          },
        },
      });
      setIsDirty(false);
      toast.success("Profile saved to database!");
      await refreshProfile();
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail || "Failed to save profile. Please check your inputs.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={cn(isDirty && "pb-16 lg:pb-0")}>
      <PageTop
        label="MAKE A STRONG FIRST IMPRESSION"
        badge={isDirty ? <Badge tone="coral">Unsaved changes</Badge> : undefined}
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEdit(true)}>
            <Pencil />
            Edit Profile
          </Button>
          <Button disabled={saving || avatar.uploading || cover.uploading} onClick={handleSaveProfileDirect}>
            {saving ? <Loader2 className="animate-spin" /> : <Check />}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </PageTop>
      <EditProfileDrawer
        open={edit}
        onOpenChange={setEdit}
        initialProfile={profile}
        onSaved={() => {
          setIsDirty(false);
          void refreshProfile();
        }}
      />
      {avatar.input}
      {cover.input}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <FormSection
            title="Basic information"
            desc="The essentials shown across your public profile."
          >
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="relative shrink-0 self-start">
                <CreatorAvatar
                  src={avatar.src || profile.photo}
                  name={profile.name}
                  className="size-24 rounded-md object-cover"
                  fallbackClassName="text-2xl font-black"
                />
                <Button
                  type="button"
                  size="icon"
                  disabled={avatar.uploading}
                  className="absolute -bottom-2 -right-2"
                  aria-label={avatar.uploading ? "Uploading profile photo" : "Change profile photo"}
                  onClick={avatar.pick}
                >
                  {avatar.uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera />}
                </Button>
              </div>
              <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
                <Labeled label="Full name *">
                  <Input
                    value={fullName}
                    onChange={(e) => markDirty(setFullName)(e.target.value)}
                    placeholder="Your full name"
                  />
                </Labeled>
                <Labeled label="Display name *">
                  <Input
                    value={displayName}
                    onChange={(e) => markDirty(setDisplayName)(e.target.value)}
                    placeholder="Public display name"
                  />
                </Labeled>
                <Labeled label="Languages">
                  <Input
                    value={languagesText}
                    onChange={(e) => markDirty(setLanguagesText)(e.target.value)}
                    placeholder="e.g. English, Malayalam, Hindi"
                  />
                </Labeled>
                <Labeled label="Primary currency">
                  <CurrencySelect value={currency} onValueChange={markDirty(setCurrency)} />
                </Labeled>
              </div>
            </div>
            <Labeled label="Bio">
              <Textarea
                value={bio}
                onChange={(e) => markDirty(setBio)(e.target.value)}
                rows={3}
                maxLength={500}
              />
              <span className="text-right text-[10px] font-normal text-muted-foreground">
                {bio.length}/500
              </span>
            </Labeled>
            <Labeled label="Categories">
              <CategoryPicker
                categories={categoriesList}
                onChange={markDirty(setCategoriesList)}
              />
            </Labeled>
          </FormSection>
          <LocationSection
            locationStr={locationText}
            onLocationChange={markDirty(setLocationText)}
            currentLocationStr={currentLocationText}
            onCurrentLocationChange={markDirty(setCurrentLocationText)}
            remoteAvailable={remoteAvailable}
            onRemoteChange={markDirty(setRemoteAvailable)}
            travelAvailable={travelAvailable}
            onTravelChange={markDirty(setTravelAvailable)}
            serviceAreasList={serviceAreas}
            onServiceAreasChange={markDirty(setServiceAreas)}
          />
          <FormSection title="Media" desc="Photo and cover shown across your profile and website.">
            <div>
              <p className="mb-2 text-xs font-bold">Cover image</p>
              <div className="relative h-40 overflow-hidden rounded-md">
                <CreatorCover src={cover.src || profile.cover} />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={cover.uploading}
                  className="absolute bottom-3 right-3"
                  onClick={cover.pick}
                >
                  {cover.uploading ? <Loader2 className="animate-spin" /> : <Upload />}
                  {cover.uploading ? "Uploading..." : "Change cover"}
                </Button>
              </div>
            </div>
          </FormSection>
          <FormSection
            title="Professional information"
            desc="Help brands understand your experience and point of view."
          >
            <Labeled label="About">
              <Textarea
                value={about}
                onChange={(e) => markDirty(setAbout)(e.target.value)}
                rows={5}
                placeholder="Tell brands about your focus, creative vision, and audience..."
              />
            </Labeled>
            <div className="grid gap-4 sm:grid-cols-2">
              <Labeled label="Creator type">
                <Input
                  value={creatorType}
                  onChange={(e) => markDirty(setCreatorType)(e.target.value)}
                  placeholder="e.g. Travel & Lifestyle Creator"
                />
              </Labeled>
              <Labeled label="Experience">
                <Input
                  value={experience}
                  onChange={(e) => markDirty(setExperience)(e.target.value)}
                  placeholder="e.g. 3 years"
                />
              </Labeled>
            </div>
            <Labeled label="Previous collaborations">
              <Input
                value={previousCollabs}
                onChange={(e) => markDirty(setPreviousCollabs)(e.target.value)}
                placeholder="Notable brand sponsors and clients"
              />
            </Labeled>
            <Labeled label="Achievements">
              <Textarea
                value={achievements}
                onChange={(e) => markDirty(setAchievements)(e.target.value)}
                placeholder="Key recognitions, milestones, or awards"
                rows={2}
              />
            </Labeled>
          </FormSection>
        </div>
        <div className="xl:sticky xl:top-24 xl:self-start">
          <SectionHead eyebrow="LIVE PREVIEW" title="Public profile" />
          <ProfilePreview locationOverride={locationText} />
        </div>
      </div>
      {isDirty && (
        <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 border-t bg-background/95 p-3 backdrop-blur-md lg:hidden">
          <Button
            className="w-full"
            disabled={saving || avatar.uploading || cover.uploading}
            onClick={handleSaveProfileDirect}
          >
            {saving ? <Loader2 className="animate-spin" /> : <Check />}
            {saving ? "Saving..." : "Save Profile Changes"}
          </Button>
        </div>
      )}
    </div>
  );
}
function formatFollowers(count: number): string {
  if (!count || count <= 0) return "0";
  if (count >= 1_000_000) return (count / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (count >= 1_000) return (count / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return count.toLocaleString();
}

function SocialPage() {
  const { profile, refreshSocialAccounts } = useCurrentCreator();
  const [request, setRequest] = useState(false);
  const [add, setAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [channels, setChannels] = useState<SocialAccountItem[]>([]);
  const [platforms, setPlatforms] = useState<SocialPlatformItem[]>([]);

  const fetchChannels = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [accs, plats] = await Promise.all([
        creatorApi.getSocialAccounts(),
        creatorApi.getSocialPlatforms().catch(() => []),
      ]);
      setChannels(Array.isArray(accs) ? accs : []);
      setPlatforms(Array.isArray(plats) ? plats : []);
      void refreshSocialAccounts();
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.detail || "Could not load your connected social accounts.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchChannels();
  }, [profile.id]);

  const totalFollowersNum = useMemo(() => {
    return channels.reduce((acc, c) => acc + (c.followers_count || 0), 0);
  }, [channels]);

  const avgEngagementStr = useMemo(() => {
    if (channels.length === 0) return "0.0%";
    const sum = channels.reduce((acc, c) => {
      const val =
        typeof c.engagement_rate === "string" ? parseFloat(c.engagement_rate) : c.engagement_rate;
      return acc + (isNaN(val) ? 0 : val);
    }, 0);
    return (sum / channels.length).toFixed(1) + "%";
  }, [channels]);

  return (
    <div>
      <PageTop label="YOUR REACH, IN ONE PLACE">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRequest(true)}>
            Request a Social Platform
          </Button>
          <Button onClick={() => setAdd(true)}>
            <Plus />
            Add Social Platform
          </Button>
        </div>
      </PageTop>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <QuickMetric
          label="Total following"
          value={formatFollowers(totalFollowersNum)}
          muted={channels.length === 0}
          detail={
            channels.length > 0
              ? `Across ${channels.length} channel${channels.length > 1 ? "s" : ""}`
              : "No channels linked"
          }
        />
        <QuickMetric
          label="Avg. engagement"
          value={avgEngagementStr}
          muted={channels.length === 0}
          detail={channels.length > 0 ? "Real-time average" : "Awaiting first channel"}
        />
        <QuickMetric
          label="Audience quality"
          value={channels.length > 0 ? "Verified Reach" : "New Account"}
          muted={channels.length === 0}
          detail={channels.length > 0 ? "Authentic audience" : "Connect your first channel"}
        />
      </div>
      {loading ? (
        <GridSkeleton count={2} />
      ) : loadError ? (
        <div className="creator-card border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchChannels()} className="gap-1.5 text-xs">
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      ) : channels.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {channels.map((a) => (
            <SocialAccountCard key={a.id} account={a} onDisconnected={fetchChannels} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No connected platforms"
          text="Connect your Instagram, YouTube, TikTok, or other channels to display verified stats and attract sponsors."
          cta="+ Add Social Platform"
          onCta={() => setAdd(true)}
        />
      )}
      <RequestPlatform open={request} onOpenChange={setRequest} />
      <AddSocial open={add} onOpenChange={setAdd} platforms={platforms} onAdded={fetchChannels} />
    </div>
  );
}

function QuickMetric({
  label,
  value,
  detail,
  muted = false,
}: {
  label: string;
  value: string;
  detail: string;
  muted?: boolean;
}) {
  return (
    <div className="creator-card p-5">
      <p className="text-xs font-bold text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-extrabold">{value}</p>
      <p className={cn("mt-1 text-[11px]", muted ? "text-muted-foreground" : "text-teal")}>
        {detail}
      </p>
    </div>
  );
}

function PlatformIcon({ name }: { name: string }) {
  const n = (name || "").toLowerCase();
  return (
    <span className="grid size-11 place-items-center rounded-md bg-primary text-primary-foreground">
      {n.includes("instagram") ? (
        <Instagram />
      ) : n.includes("youtube") ? (
        <Youtube />
      ) : n.includes("linkedin") ? (
        <Linkedin />
      ) : (
        <Share2 />
      )}
    </span>
  );
}

function SocialAccountCard({
  account,
  onDisconnected,
}: {
  account: SocialAccountItem;
  onDisconnected?: () => void;
}) {
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDisconnect = async () => {
    try {
      setDisconnecting(true);
      await creatorApi.disconnectSocialAccount(account.id);
      toast.success(`${account.platform_name || account.platform} disconnected`);
      setConfirmOpen(false);
      onDisconnected?.();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to disconnect account");
    } finally {
      setDisconnecting(false);
    }
  };

  const engagementDisplay =
    typeof account.engagement_rate === "string"
      ? account.engagement_rate.includes("%")
        ? account.engagement_rate
        : `${account.engagement_rate}%`
      : `${Number(account.engagement_rate).toFixed(1)}%`;

  return (
    <div className="creator-card p-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <PlatformIcon name={account.platform_name || account.platform} />
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h3 className="font-extrabold">{account.platform_name || account.platform}</h3>
            {account.is_verified && (
              <BadgeCheck className="size-4 text-teal" aria-label="Verified social account" />
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">@{account.username}</p>
        </div>
        <Badge tone="teal">
          <span className="size-1.5 rounded-full bg-teal" />
          CONNECTED
        </Badge>
      </div>
      <div className="mt-6 grid grid-cols-3 divide-x border-y py-4 text-center">
        <div>
          <strong className="block text-lg">{formatFollowers(account.followers_count)}</strong>
          <span className="text-[10px] text-muted-foreground">Followers</span>
        </div>
        <div>
          <strong className="block text-lg">{formatFollowers(account.following_count)}</strong>
          <span className="text-[10px] text-muted-foreground">Following</span>
        </div>
        <div>
          <strong className="block text-lg text-teal">{engagementDisplay}</strong>
          <span className="text-[10px] text-muted-foreground">Engagement</span>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
        {account.profile_url ? (
          <a
            href={account.profile_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-teal hover:underline"
          >
            <ExternalLink className="size-3" /> View Channel
          </a>
        ) : (
          <span />
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
        >
          Disconnect
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disconnect {account.platform_name || account.platform}?</DialogTitle>
            <DialogDescription>
              Are you sure you want to disconnect @{account.username}? Brand sponsors will no longer
              see verified metrics for this channel.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={disconnecting}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDisconnect} disabled={disconnecting}>
              {disconnecting ? "Disconnecting..." : "Disconnect Channel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RequestPlatform({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [platformUrl, setPlatformUrl] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Please enter the platform name");
      return;
    }
    try {
      setSubmitting(true);
      await creatorApi.requestSocialPlatform({
        platform_name: name.trim(),
        profile_url: profileUrl.trim() || platformUrl.trim(),
        note: notes.trim(),
      });
      toast.success("Platform request submitted for review!");
      onOpenChange(false);
      setName("");
      setPlatformUrl("");
      setProfileUrl("");
      setNotes("");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to submit platform request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a social platform</DialogTitle>
          <DialogDescription>
            Tell us what connection would help your creator business.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
        >
          <Labeled label="Platform name">
            <Input
              placeholder="e.g. ShareChat, Bluesky"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Labeled>
          <Labeled label="Platform homepage URL">
            <Input
              type="url"
              placeholder="https://platform.com"
              value={platformUrl}
              onChange={(e) => setPlatformUrl(e.target.value)}
            />
          </Labeled>
          <Labeled label="Your profile URL">
            <Input
              type="url"
              placeholder="https://platform.com/yourname"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
            />
          </Labeled>
          <Labeled label="Reason / notes">
            <Textarea
              placeholder="How do you use this platform and what features are essential?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Labeled>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddSocial({
  open,
  onOpenChange,
  platforms,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  platforms?: SocialPlatformItem[];
  onAdded?: () => void;
}) {
  const [platform, setPlatform] = useState("");
  const [username, setUsername] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [urlManuallyEdited, setUrlManuallyEdited] = useState(false);
  const [followers, setFollowers] = useState("");
  const [engagement, setEngagement] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const availablePlatforms = useMemo(() => {
    if (platforms && platforms.length > 0)
      return platforms.map((p) => ({ label: p.name, value: p.id }));
    return [
      { label: "Instagram", value: "Instagram" },
      { label: "YouTube", value: "YouTube" },
      { label: "TikTok", value: "TikTok" },
      { label: "Facebook", value: "Facebook" },
      { label: "LinkedIn", value: "LinkedIn" },
      { label: "X", value: "X" },
      { label: "Pinterest", value: "Pinterest" },
      { label: "Threads", value: "Threads" },
    ];
  }, [platforms]);

  const getSuggestedUrl = (platIdOrName: string, handle: string) => {
    const clean = handle.trim().replace(/^@/, "");
    if (!clean) return "";
    const matched = availablePlatforms.find((x) => x.value === platIdOrName);
    const plat = (matched ? matched.label : platIdOrName).toLowerCase();
    if (plat.includes("instagram")) return `https://instagram.com/${clean}`;
    if (plat.includes("youtube")) return `https://youtube.com/@${clean}`;
    if (plat.includes("tiktok")) return `https://tiktok.com/@${clean}`;
    if (plat.includes("x") || plat.includes("twitter")) return `https://x.com/${clean}`;
    if (plat.includes("linkedin")) return `https://linkedin.com/in/${clean}`;
    if (plat.includes("facebook")) return `https://facebook.com/${clean}`;
    if (plat.includes("pinterest")) return `https://pinterest.com/${clean}`;
    if (plat.includes("threads")) return `https://threads.net/@${clean}`;
    return plat ? `https://${plat}.com/${clean}` : "";
  };

  const handleUsernameChange = (val: string) => {
    setUsername(val);
    if (!urlManuallyEdited && platform) {
      setProfileUrl(getSuggestedUrl(platform, val));
    }
  };

  const handlePlatformChange = (val: string) => {
    setPlatform(val);
    if (!urlManuallyEdited && username.trim()) {
      setProfileUrl(getSuggestedUrl(val, username));
    }
  };

  const handleConnect = async () => {
    if (!platform) {
      toast.error("Please select a platform");
      return;
    }
    if (!username.trim()) {
      toast.error("Please enter your channel handle or username");
      return;
    }
    if (!profileUrl.trim() || !profileUrl.startsWith("http")) {
      toast.error("Please enter a valid URL (starting with https://)");
      return;
    }

    const lower = profileUrl.toLowerCase();
    if (
      lower.includes("google.com/search") ||
      lower.includes("bing.com") ||
      lower.includes("duckduckgo.com")
    ) {
      toast.error(
        "Please enter your direct profile URL (e.g. https://instagram.com/username), not a search query.",
      );
      return;
    }

    try {
      setSubmitting(true);
      await creatorApi.connectSocialAccount({
        platform,
        username: username.trim(),
        profile_url: profileUrl.trim(),
        followers_count: followers ? Math.max(0, parseInt(followers.replace(/[^0-9]/g, "")) || 0) : 0,
        engagement_rate: engagement
          ? Math.max(0, parseFloat(engagement.replace(/[^0-9.]/g, "")) || 0)
          : 0,
      });
      toast.success("Social platform connected successfully!");
      onOpenChange(false);
      setPlatform("");
      setUsername("");
      setProfileUrl("");
      setUrlManuallyEdited(false);
      setFollowers("");
      setEngagement("");
      onAdded?.();
    } catch (e: any) {
      const data = e?.response?.data;
      let msg = "Failed to connect social platform";
      if (typeof data === "string") {
        msg = data;
      } else if (data?.detail) {
        msg = data.detail;
      } else if (data?.profile_url) {
        msg = Array.isArray(data.profile_url) ? data.profile_url[0] : String(data.profile_url);
      } else if (data && typeof data === "object") {
        const firstVal = Object.values(data)[0];
        if (Array.isArray(firstVal) && firstVal.length > 0) msg = String(firstVal[0]);
        else if (typeof firstVal === "string") msg = String(firstVal);
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setUrlManuallyEdited(false);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add social platform</DialogTitle>
          <DialogDescription>
            Connect another channel to showcase your verified audience.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void handleConnect();
          }}
        >
          <Labeled label="Platform">
            <Select value={platform} onValueChange={handlePlatformChange}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a platform" />
              </SelectTrigger>
              <SelectContent>
                {availablePlatforms.map((x) => (
                  <SelectItem key={x.value} value={x.value}>
                    {x.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Labeled>
          <Labeled label="Username / Handle">
            <Input
              placeholder="e.g. ananya.travels"
              value={username}
              onChange={(e) => handleUsernameChange(e.target.value)}
            />
          </Labeled>
          <Labeled label="Profile URL">
            <Input
              type="url"
              placeholder="https://instagram.com/ananya.travels"
              value={profileUrl}
              onChange={(e) => {
                setProfileUrl(e.target.value);
                setUrlManuallyEdited(Boolean(e.target.value.trim()));
              }}
            />
          </Labeled>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Labeled label="Followers count">
              <Input
                type="number"
                min={0}
                placeholder="e.g. 50000"
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
              />
            </Labeled>
            <Labeled label="Engagement rate (%)">
              <Input
                type="number"
                min={0}
                step="0.1"
                placeholder="e.g. 4.5"
                value={engagement}
                onChange={(e) => setEngagement(e.target.value)}
              />
            </Labeled>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Connecting..." : "Connect platform"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PortfolioPage() {
  const { portfolio, portfolioLoading, portfolioError, refreshPortfolio } = useCurrentCreator();
  const [viewMode, setViewMode] = useState<"feed" | "legacy">("feed");
  const [reorder, setReorder] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderedItems, setOrderedItems] = useState<WorkspacePortfolioItem[]>(portfolio);
  const [selected, setSelected] = useState<WorkspacePortfolioItem | null>(null);
  const [add, setAdd] = useState(false);
  const [editing, setEditing] = useState<WorkspacePortfolioItem | null>(null);
  const [filter, setFilter] = useState("All work");

  useEffect(() => {
    setOrderedItems(portfolio);
  }, [portfolio]);

  const moveItem = (index: number, delta: -1 | 1) => {
    setOrderedItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const current = copy[index];
      const swapped = copy[target];
      if (!current || !swapped) return prev;
      copy[index] = swapped;
      copy[target] = current;
      return copy;
    });
  };

  const handleToggleReorder = async () => {
    if (!reorder) {
      setOrderedItems(portfolio);
      setReorder(true);
      toast.info("Use the arrows on each item to adjust order, then click Save order.");
      return;
    }

    setSavingOrder(true);
    try {
      await creatorApi.reorderPortfolio(
        orderedItems.map((item, idx) => ({ id: item.id, order: idx })),
      );
      await refreshPortfolio();
      setReorder(false);
      toast.success("Portfolio order saved!");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to save portfolio order.");
    } finally {
      setSavingOrder(false);
    }
  };

  const items = (reorder ? orderedItems : portfolio).filter(
    (p) =>
      filter === "All work" ||
      p.format.toLowerCase() === filter.toLowerCase() ||
      (filter === "Reels" && p.format.toLowerCase() === "reel") ||
      (filter === "Campaigns" && p.format.toLowerCase() === "campaign"),
  );

  return (
    <div>
      <PageTop label="YOUR BEST WORK, BEAUTIFULLY CURATED">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={viewMode === "feed" ? "default" : "outline"}
            onClick={() => setViewMode("feed")}
          >
            Feed Posts & Collabs
          </Button>
          <Button
            size="sm"
            variant={viewMode === "legacy" ? "default" : "outline"}
            onClick={() => setViewMode("legacy")}
          >
            Portfolio Grid ({portfolio.length})
          </Button>
          {viewMode === "legacy" && (
            <>
              <Button
                variant={reorder ? "secondary" : "outline"}
                disabled={savingOrder || portfolio.length < 2}
                onClick={() => void handleToggleReorder()}
              >
                <Grid3X3 />
                {savingOrder ? "Saving..." : reorder ? "Save order" : "Reorder"}
              </Button>
              <Button onClick={() => setAdd(true)}>
                <Plus />
                Add Portfolio Item
              </Button>
            </>
          )}
        </div>
      </PageTop>
      {viewMode === "feed" ? (
        <SocialFeedManager />
      ) : (
        <>
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            {["All work", "Reels", "Campaigns", "Video", "Editorial", "UGC"].map((x) => (
              <Button
                key={x}
                size="sm"
                variant={filter === x ? "default" : "outline"}
                onClick={() => setFilter(x)}
              >
                {x}
              </Button>
            ))}
          </div>
          {portfolioLoading && portfolio.length === 0 ? (
            <GridSkeleton count={6} />
          ) : portfolioError && portfolio.length === 0 ? (
            <div className="creator-card border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span>{portfolioError}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refreshPortfolio()}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className="size-3.5" /> Retry
              </Button>
            </div>
          ) : items.length ? (
            <PortfolioGrid
              items={items}
              onSelect={setSelected}
              reorder={reorder}
              onMove={moveItem}
            />
          ) : portfolio.length > 0 ? (
            <EmptyState
              title={`No ${filter} items yet`}
              text="No items match this category filter. View all your work or add a new item."
              cta="Show all work"
              onCta={() => setFilter("All work")}
            />
          ) : (
            <EmptyState
              title="Showcase your best work"
              text="Add your first project or campaign reel to attract brand sponsors."
              cta="+ Add First Item"
              onCta={() => setAdd(true)}
            />
          )}
        </>
      )}
      <PortfolioPreview
        item={selected}
        onClose={() => setSelected(null)}
        onEdit={(i) => {
          setSelected(null);
          setEditing(i);
        }}
        onDeleted={() => void refreshPortfolio()}
      />
      <EditPortfolioDialog
        key={editing?.id}
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={() => void refreshPortfolio()}
      />
      <AddPortfolio open={add} onOpenChange={setAdd} onAdded={() => void refreshPortfolio()} />
    </div>
  );
}
function isVideoMedia(item: Pick<WorkspacePortfolioItem, "image" | "mediaType">): boolean {
  return (
    item.mediaType?.toUpperCase() === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item.image || "")
  );
}
function PortfolioGrid({
  items,
  onSelect,
  reorder,
  onMove,
}: {
  items: WorkspacePortfolioItem[];
  onSelect: (x: WorkspacePortfolioItem) => void;
  reorder: boolean;
  onMove?: (index: number, delta: -1 | 1) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
      {items.map((p, i) => {
        const resolvedUrl = resolveMediaUrl(p.image) || p.image;
        const isVid = isVideoMedia(p);
        return (
          <div
            key={p.id}
            className={cn(
              "group relative overflow-hidden rounded-md bg-muted text-left",
              i === 0 && "sm:col-span-2 sm:row-span-2",
              reorder && "ring-2 ring-coral/40",
            )}
          >
            <button
              type="button"
              onClick={() => !reorder && onSelect(p)}
              className="block h-full w-full text-left"
            >
              {resolvedUrl ? (
                isVid ? (
                  <video
                    src={resolvedUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className={cn(
                      "aspect-square h-full w-full object-cover",
                      i === 0 && "sm:aspect-auto",
                    )}
                  />
                ) : (
                  <img
                    src={resolvedUrl}
                    alt={p.title}
                    loading="lazy"
                    className={cn(
                      "aspect-square h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]",
                      i === 0 && "sm:aspect-auto",
                    )}
                  />
                )
              ) : (
                <div className="aspect-square h-full w-full bg-gradient-to-br from-primary/10 to-coral/15 flex items-center justify-center p-4 text-center">
                  <span className="text-xs font-bold text-muted-foreground">{p.title}</span>
                </div>
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-primary/85 via-transparent to-transparent" />
              <span className="absolute left-3 top-3">
                <Badge tone="dark">{p.format}</Badge>
              </span>
              <span className="absolute inset-x-0 bottom-0 p-3 text-primary-foreground sm:p-4">
                <strong className="line-clamp-2 text-sm sm:text-base">{p.title}</strong>
                <span className="mt-1 hidden text-xs text-primary-foreground/70 sm:block">
                  {p.brand} · {p.views} views
                </span>
              </span>
            </button>
            {reorder && (
              <div className="absolute right-2 top-2 flex items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="size-7"
                  disabled={i === 0}
                  aria-label={`Move ${p.title} earlier`}
                  onClick={() => onMove?.(i, -1)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="size-7"
                  disabled={i === items.length - 1}
                  aria-label={`Move ${p.title} later`}
                  onClick={() => onMove?.(i, 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
function PortfolioPreview({
  item,
  onClose,
  onEdit,
  onDeleted,
}: {
  item: WorkspacePortfolioItem | null;
  onClose: () => void;
  onEdit: (i: WorkspacePortfolioItem) => void;
  onDeleted?: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const resolvedUrl = item ? resolveMediaUrl(item.image) || item.image : "";
  const isVid = item ? isVideoMedia(item) : false;

  const handleConfirmDelete = async () => {
    if (!item) return;
    setDeleting(true);
    try {
      await creatorApi.deletePortfolioItem(item.id);
      toast.success("Item removed from portfolio");
      setConfirmDelete(false);
      onDeleted?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to remove portfolio item.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog
        open={!!item}
        onOpenChange={(o) => {
          if (!o) {
            setConfirmDelete(false);
            onClose();
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto p-0 sm:max-w-3xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{item?.title || "Portfolio item"}</DialogTitle>
            <DialogDescription>
              {item ? `${item.format} created for ${item.brand}` : "Portfolio item preview"}
            </DialogDescription>
          </DialogHeader>
          {item && (
            <div className="grid md:grid-cols-[1.15fr_.85fr]">
              {resolvedUrl ? (
                isVid ? (
                  <video
                    src={resolvedUrl}
                    controls
                    playsInline
                    className="h-full max-h-[70vh] w-full bg-black object-contain"
                  />
                ) : (
                  <img
                    src={resolvedUrl}
                    alt={item.title}
                    className="h-full max-h-[70vh] w-full object-cover"
                  />
                )
              ) : (
                <div className="h-full min-h-[300px] w-full bg-muted flex items-center justify-center p-6 text-center text-muted-foreground">
                  <span className="font-bold">{item.title}</span>
                </div>
              )}
              <div className="p-6">
                <Badge tone="coral">{item.format}</Badge>
                <h3 className="mt-4 font-display text-3xl">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {item.description || `Showcase piece created with ${item.brand}.`}
                </p>
                <div className="mt-6 space-y-3 border-y py-4 text-xs">
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Client</span>
                    <strong>{item.brand}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Published</span>
                    <strong>{item.date}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Views</span>
                    <strong>{item.views}</strong>
                  </p>
                </div>
                <div className="mt-6 flex gap-2">
                  <Button className="flex-1" onClick={() => item && onEdit(item)}>
                    <Pencil />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Delete portfolio item"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete portfolio item?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove &ldquo;{item?.title}&rdquo; from your portfolio?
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
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? "Removing..." : "Delete item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
function AddPortfolio({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onAdded?: () => void;
}) {
  const img = useImagePicker(
    "",
    "IMAGE",
    undefined,
    "image/*,video/mp4,video/webm,video/quicktime",
  );
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [formatTag, setFormatTag] = useState("Reel");
  const [date, setDate] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      img.reset();
      setTitle("");
      setBrand("");
      setFormatTag("Reel");
      setDate("");
      setDesc("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleAdd = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (img.uploading) {
      toast.error("Wait for the media upload to finish");
      return;
    }
    if (!img.src || img.src.startsWith("blob:")) {
      toast.error("Please upload an image or video before adding to your portfolio.");
      return;
    }
    setSaving(true);
    try {
      await creatorApi.createPortfolioItem({
        title: title.trim(),
        brand_name: brand.trim() || "Brand Client",
        format_tag: formatTag,
        media_type: img.isVideo ? "VIDEO" : formatTag === "Reel" ? "REEL" : "IMAGE",
        image: img.src,
        media_url: img.src,
        description: desc.trim(),
        ...(date ? { deliverable_date: date } : {}),
      });
      toast.success("Portfolio item added to profile!");
      img.reset();
      setTitle("");
      setBrand("");
      setDate("");
      setDesc("");
      onAdded?.();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not add portfolio item. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add portfolio item</DialogTitle>
          <DialogDescription>Add campaign work, a reel, video or image story.</DialogDescription>
        </DialogHeader>
        <div className="relative h-32 overflow-hidden rounded-md border border-dashed bg-muted/50">
          {img.src ? (
            img.isVideo ? (
              <video src={img.src} controls className="h-full w-full object-cover" />
            ) : (
              <img src={img.src} alt="" className="h-full w-full object-cover" />
            )
          ) : (
            <button
              type="button"
              onClick={img.pick}
              disabled={img.uploading}
              className="grid h-full w-full place-items-center text-center"
            >
              <span>
                <ImagePlus className="mx-auto mb-1 text-coral" />
                <strong className="block text-xs">Upload media</strong>
                <small className="text-[10px] text-muted-foreground">
                  JPG, PNG, WebP or MP4/WebM/MOV video
                </small>
              </span>
            </button>
          )}
          {img.src && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={img.uploading}
              className="absolute bottom-2 right-2"
              onClick={img.pick}
            >
              {img.uploading ? "Uploading..." : "Replace"}
            </Button>
          )}
          {img.input}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labeled label="Title">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Campaign title"
            />
          </Labeled>
          <Labeled label="Brand / client">
            <Input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Brand name"
            />
          </Labeled>
          <Labeled label="Format">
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
          </Labeled>
          <Labeled label="Date">
            <Input value={date} onChange={(e) => setDate(e.target.value)} type="date" />
          </Labeled>
        </div>
        <Labeled label="Description">
          <Textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Tell the story behind this work"
          />
        </Labeled>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={saving || img.uploading} onClick={() => void handleAdd()}>
            {saving ? "Saving..." : img.uploading ? "Uploading..." : "Add to portfolio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ServicesPage() {
  const { profile, services, servicesLoading, servicesError, refreshServices } = useCurrentCreator();
  const [add, setAdd] = useState(false);
  const [sName, setSName] = useState("");
  const [sDesc, setSDesc] = useState("");
  const [sPrice, setSPrice] = useState("500");
  const [sTurnaround, setSTurnaround] = useState("7");
  const [sDeliv, setSDeliv] = useState("1 video · 2 revisions");
  const [contactPrice, setContactPrice] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAddService = async () => {
    if (!sName.trim()) {
      toast.error("Service name is required");
      return;
    }
    const numericPrice = Number(sPrice);
    if (!contactPrice && (!Number.isFinite(numericPrice) || numericPrice <= 0)) {
      toast.error("Please enter a valid price greater than 0, or check Contact for Price.");
      return;
    }
    setSaving(true);
    try {
      await creatorApi.createService({
        name: sName.trim(),
        description: sDesc.trim(),
        starting_price_cents: contactPrice ? 0 : Math.round(numericPrice * 100),
        currency: profile.currency || "INR",
        turnaround_days: Math.max(1, parseInt(sTurnaround, 10) || 7),
        deliverables_spec: sDeliv.trim() || "1 deliverable",
        is_active: true,
        is_contact_for_price: contactPrice,
      });
      toast.success("Service tier added successfully!");
      setSName("");
      setSDesc("");
      setContactPrice(false);
      setAdd(false);
      void refreshServices();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to add service. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageTop label="TURN CREATIVITY INTO CLEAR OFFERS">
        <Button onClick={() => setAdd(true)}>
          <Plus />
          Add Service
        </Button>
      </PageTop>
      {servicesLoading && services.length === 0 ? (
        <GridSkeleton count={3} />
      ) : servicesError && services.length === 0 ? (
        <div className="creator-card border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{servicesError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshServices()}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      ) : services.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((s, i) => (
            <ServiceCard
              key={s.id}
              service={s}
              index={i}
              onUpdated={() => void refreshServices()}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No services packaged yet"
          text="Define your rate cards (Reels, Stories, UGC) for brands to book directly."
          cta="+ Add First Service"
          onCta={() => setAdd(true)}
        />
      )}
      <Dialog open={add} onOpenChange={setAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a service</DialogTitle>
            <DialogDescription>Create a clear offer brands can inquire about.</DialogDescription>
          </DialogHeader>
          <Labeled label="Service name">
            <Input
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="e.g. YouTube Short"
            />
          </Labeled>
          <Labeled label="Description">
            <Textarea
              value={sDesc}
              onChange={(e) => setSDesc(e.target.value)}
              placeholder="What is included?"
            />
          </Labeled>
          <div className="grid gap-4 sm:grid-cols-2">
            {!contactPrice && (
              <Labeled label={`Starting price (${profile.currency || "INR"})`}>
                <Input
                  type="number"
                  min={1}
                  value={sPrice}
                  onChange={(e) => setSPrice(e.target.value)}
                  placeholder={`e.g. ${formatMoney({ amount: 500, currency: profile.currency || "INR" })}`}
                />
              </Labeled>
            )}
            <Labeled label="Turnaround (days)">
              <Input
                type="number"
                min={1}
                value={sTurnaround}
                onChange={(e) => setSTurnaround(e.target.value)}
                placeholder="7"
              />
            </Labeled>
          </div>
          <Labeled label="Deliverables">
            <Input
              value={sDeliv}
              onChange={(e) => setSDeliv(e.target.value)}
              placeholder="1 video · 2 revisions"
            />
          </Labeled>
          <label className="flex items-center gap-2 text-xs font-bold">
            <Checkbox checked={contactPrice} onCheckedChange={(v) => setContactPrice(!!v)} />{" "}
            Contact for Price
          </label>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setAdd(false)}
            >
              Cancel
            </Button>
            <Button disabled={saving} onClick={handleAddService}>
              {saving ? "Saving..." : "Add service"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function ServiceCard({
  service,
  index,
  onUpdated,
}: {
  service: WorkspaceServiceItem;
  index: number;
  onUpdated?: () => void;
}) {
  const [active, setActive] = useState(service.active);
  const [toggling, setToggling] = useState(false);
  const [edit, setEdit] = useState(false);

  useEffect(() => {
    setActive(service.active);
  }, [service.active]);

  const handleToggle = async (checked: boolean) => {
    setActive(checked);
    setToggling(true);
    try {
      await creatorApi.updateService(service.id, { is_active: checked });
      toast.success(`Service is now ${checked ? "active" : "hidden"}`);
      onUpdated?.();
    } catch (err: any) {
      setActive(!checked);
      toast.error(err?.response?.data?.detail || "Failed to update service status.");
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="creator-card flex min-h-64 flex-col p-5">
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "grid size-10 place-items-center rounded-md",
            index % 2 ? "bg-teal-soft text-teal" : "bg-coral-soft text-coral",
          )}
        >
          {index % 2 ? <Camera /> : <Play />}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-muted-foreground">
            {active ? "ACTIVE" : "HIDDEN"}
          </span>
          <Switch
            checked={active}
            disabled={toggling}
            aria-label={`Toggle ${service.name} visibility`}
            onCheckedChange={(v) => void handleToggle(v)}
          />
        </div>
      </div>
      <h3 className="mt-5 text-lg font-extrabold">{service.name}</h3>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{service.description}</p>
      <div className="mt-4 flex-1 space-y-2 border-t pt-4 text-xs">
        <p>
          <span className="text-muted-foreground">Includes · </span>
          {service.deliverables}
        </p>
        <p>
          <span className="text-muted-foreground">Turnaround · </span>
          {service.turnaround}
        </p>
      </div>
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Starting at</p>
          <strong className="text-lg">{formatMoney(service.price)}</strong>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setEdit(true)}
          aria-label={`Edit ${service.name}`}
        >
          <Pencil />
        </Button>
      </div>
      <EditServiceDialog
        key={service.id}
        service={edit ? service : null}
        onClose={() => setEdit(false)}
        onSaved={onUpdated}
        onDeleted={onUpdated}
      />
    </div>
  );
}

function WebsitePage() {
  const { profile, portfolio, services, refreshProfile } = useCurrentCreator();
  const [website, setWebsite] = useState<CreatorWebsiteData | null>(null);
  const [loadingSite, setLoadingSite] = useState(true);
  const [siteError, setSiteError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);
  const [confirmUnpublishOpen, setConfirmUnpublishOpen] = useState(false);
  const [confirmUnsavedPublishOpen, setConfirmUnsavedPublishOpen] = useState(false);
  const [domainOpen, setDomainOpen] = useState(false);

  const loadWebsite = () => {
    setLoadingSite(true);
    setSiteError(null);
    creatorApi
      .getWebsite()
      .then((data) => {
        setWebsite(data);
        setTitle(data.title || profile.name || "");
        setTagline(data.tagline || profile.bio || "");
        setSubdomain(data.subdomain || "");
        setExternalUrl(data.external_url || "");
      })
      .catch((err: any) => {
        setSiteError(
          err?.response?.data?.detail || "Could not load your website settings from the server.",
        );
        const fallbackSlug = (profile.handle || "creator")
          .replace(/^@/, "")
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "");
        setTitle((prev) => prev || profile.name || "");
        setTagline((prev) => prev || profile.bio || "");
        setSubdomain((prev) => prev || fallbackSlug);
      })
      .finally(() => setLoadingSite(false));
  };

  useEffect(() => {
    loadWebsite();
  }, []);

  const cleanSub = (subdomain || profile.handle || "creator")
    .replace(/^@/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const publicDomain = getPublicDomain();
  const canonicalUrl = `https://${cleanSub}.${publicDomain}`;
  const openUrl = getPortfolioOpenUrl(cleanSub);
  const isSuspended = website?.status === "SUSPENDED";
  const isPublished = Boolean(
    website?.is_published && website?.status !== "DRAFT" && website?.status !== "SUSPENDED",
  );

  const isDirtySite = Boolean(
    website &&
      (title.trim() !== (website.title || profile.name || "").trim() ||
        tagline.trim() !== (website.tagline || profile.bio || "").trim() ||
        subdomain.trim().toLowerCase() !== (website.subdomain || "").trim().toLowerCase() ||
        externalUrl.trim() !== (website.external_url || "").trim()),
  );

  const saveContent = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const updated = await creatorApi.updateWebsite({
        title: title.trim(),
        tagline: tagline.trim(),
        subdomain: subdomain.trim().toLowerCase(),
        external_url: externalUrl.trim(),
      });
      setWebsite(updated);
      setTitle(updated.title || "");
      setTagline(updated.tagline || "");
      setSubdomain(updated.subdomain || "");
      setExternalUrl(updated.external_url || "");
      toast.success("Portfolio website settings saved");
      await refreshProfile();
      return true;
    } catch (err: any) {
      const errData = err?.response?.data;
      const msg =
        errData?.subdomain?.[0] ||
        errData?.external_url?.[0] ||
        errData?.detail ||
        "Failed to save portfolio settings.";
      toast.error(msg);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContent = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await saveContent();
  };

  const executeTogglePublish = async (saveFirst = false) => {
    if (saveFirst) {
      const saved = await saveContent();
      if (!saved) return;
    }
    setTogglingPublish(true);
    try {
      const updated = isPublished
        ? await creatorApi.unpublishWebsite()
        : await creatorApi.publishWebsite();
      setWebsite(updated);
      toast.success(
        updated.is_published
          ? "Your standardized portfolio is now live!"
          : "Your portfolio has been unpublished to Draft.",
      );
      await refreshProfile();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Unable to update publish state.");
    } finally {
      setTogglingPublish(false);
      setConfirmUnpublishOpen(false);
      setConfirmUnsavedPublishOpen(false);
    }
  };

  const handlePublishClick = () => {
    if (isPublished) {
      setConfirmUnpublishOpen(true);
      return;
    }
    if (isDirtySite) {
      setConfirmUnsavedPublishOpen(true);
      return;
    }
    void executeTogglePublish(false);
  };

  if (loadingSite && !website && !siteError) {
    return <WorkspacePageSkeleton />;
  }

  return (
    <div>
      <PageTop label="STANDARDIZED CREATOR PORTFOLIO">
        <div className="flex flex-wrap gap-2">
          {isPublished && (
            <Button
              variant="outline"
              onClick={() => window.open(openUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink />
              View Website
            </Button>
          )}
          <Button
            variant={isPublished ? "outline" : "default"}
            disabled={loadingSite || togglingPublish || isSuspended}
            onClick={handlePublishClick}
          >
            {isPublished ? (
              <>
                <X />
                {togglingPublish ? "Updating..." : "Unpublish"}
              </>
            ) : (
              <>
                <Sparkles />
                {togglingPublish ? "Publishing..." : "Publish Portfolio"}
              </>
            )}
          </Button>
        </div>
      </PageTop>

      {siteError && (
        <div className="mb-6 creator-card border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{siteError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadWebsite}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      )}

      {/* Live Status Banner */}
      <div
        className={cn(
          "creator-card p-5 mb-6",
          isSuspended
            ? "border-destructive/40 bg-destructive/5"
            : isPublished
              ? "border-teal/30 bg-teal-soft/40"
              : "bg-card",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full",
                isSuspended
                  ? "bg-destructive text-destructive-foreground"
                  : isPublished
                    ? "bg-teal text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {isPublished ? <Check /> : <Globe2 className="size-5" />}
            </span>
            <div className="min-w-0">
              <h3 className="font-extrabold">
                {isSuspended
                  ? "Portfolio suspended by moderation"
                  : isPublished
                    ? "Your Influencers.com portfolio is live"
                    : "Your portfolio is currently in Draft"}
              </h3>
              <p className="break-all font-mono text-xs text-muted-foreground">{canonicalUrl}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={isSuspended ? "coral" : isPublished ? "teal" : "neutral"}>
              {isSuspended ? "SUSPENDED" : isPublished ? "PUBLISHED" : "DRAFT"}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Approx. views:{" "}
              <strong className="text-foreground">{website?.visitors_count ?? 0}</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
        {/* Left: Content & URL Settings Form */}
        <div className="min-w-0 space-y-4">
          <FormSection
            title="Portfolio header & URL"
            desc="Design and section layout are standardized by Influencers.com. Manage your public text and URL below."
          >
            <form className="grid gap-4" onSubmit={(e) => void handleSaveContent(e)}>
              <Labeled label="Portfolio headline">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={profile.name || "Your creator name"}
                  maxLength={200}
                />
              </Labeled>
              <Labeled label="Tagline / Introduction">
                <Textarea
                  rows={3}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Short tagline shown on your portfolio banner..."
                  maxLength={255}
                />
                <span className="text-right text-[10px] font-normal text-muted-foreground">
                  {tagline.length}/255
                </span>
              </Labeled>
              <Labeled label="Portfolio subdomain">
                <div className="flex items-center rounded-md border bg-background px-3 focus-within:ring-1 focus-within:ring-ring">
                  <input
                    value={subdomain}
                    onChange={(e) =>
                      setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    placeholder="yourname"
                    maxLength={63}
                    className="h-9 min-w-0 w-full bg-transparent text-sm outline-none font-mono"
                  />
                  <span className="shrink-0 text-xs text-muted-foreground font-mono">
                    .{publicDomain}
                  </span>
                </div>
              </Labeled>
              <Labeled label="Existing external website (optional)">
                <Input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://yourpersonalwebsite.com"
                  maxLength={500}
                />
              </Labeled>
              <Button type="submit" disabled={saving || loadingSite} className="w-full">
                {saving ? "Saving..." : "Save Portfolio Info"}
              </Button>
            </form>
          </FormSection>

          <FormSection
            title="Portfolio content sources"
            desc="Your live portfolio pulls verified information from your Creator Hub modules."
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="outline" size="sm" asChild className="justify-start">
                <Link to="/profile">
                  <UserRound /> Profile & Bio
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="justify-start">
                <Link to="/portfolio">
                  <ImagePlus /> Portfolio ({portfolio.length})
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="justify-start">
                <Link to="/services">
                  <BriefcaseBusiness /> Services ({services.length})
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="justify-start">
                <Link to="/social-media">
                  <Share2 /> Social Accounts
                </Link>
              </Button>
            </div>
          </FormSection>

          <FormSection
            title="Custom website & custom domain"
            desc="Connect your own domain or request a bespoke custom site"
          >
            <p className="text-xs leading-5 text-muted-foreground">
              Link your own custom domain with DNS verification, or reach out to our team for
              bespoke animations and custom layouts.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setDomainOpen(true)}
            >
              <Globe2 className="size-3.5" /> Connect Custom Domain
            </Button>
          </FormSection>
        </div>

        {/* Right: Real-Data Standardized Portfolio Preview */}
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Standardized Portfolio Preview
            </span>
            <span className="break-all font-mono text-xs text-muted-foreground">
              {displayUrlPreview(cleanSub, publicDomain)}
            </span>
          </div>
          <div className="creator-card bg-muted p-3 sm:p-5">
            <WebsitePreview
              titleOverride={title}
              taglineOverride={tagline}
              externalUrlOverride={externalUrl}
            />
          </div>
        </div>
      </div>

      <DomainDialog
        open={domainOpen}
        onOpenChange={setDomainOpen}
        onConnected={() => loadWebsite()}
      />

      <Dialog open={confirmUnpublishOpen} onOpenChange={setConfirmUnpublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unpublish your portfolio?</DialogTitle>
            <DialogDescription>
              Your public portfolio at {canonicalUrl} will revert to Draft and will no longer be
              visible to brands until you publish again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={togglingPublish}
              onClick={() => setConfirmUnpublishOpen(false)}
            >
              Keep Live
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={togglingPublish}
              onClick={() => void executeTogglePublish(false)}
            >
              {togglingPublish ? "Unpublishing..." : "Confirm Unpublish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmUnsavedPublishOpen} onOpenChange={setConfirmUnsavedPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>You have unsaved portfolio edits</DialogTitle>
            <DialogDescription>
              Save your latest headline, tagline, or subdomain changes before publishing so brands
              see your updated portfolio right away.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving || togglingPublish}
              onClick={() => void executeTogglePublish(false)}
            >
              Publish Without Saving
            </Button>
            <Button
              type="button"
              disabled={saving || togglingPublish}
              onClick={() => void executeTogglePublish(true)}
            >
              {saving || togglingPublish ? "Publishing..." : "Save & Publish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function displayUrlPreview(slug: string, domain: string): string {
  return `https://${slug || "creator"}.${domain}`;
}

function WebsitePreview({
  compact = false,
  titleOverride,
  taglineOverride,
  externalUrlOverride,
}: {
  compact?: boolean;
  titleOverride?: string;
  taglineOverride?: string;
  externalUrlOverride?: string;
}) {
  const { profile, portfolio, services } = useCurrentCreator();
  const displayTitle = (titleOverride ?? "").trim() || profile.name || "Creator";
  const displayTagline = (taglineOverride ?? "").trim() || profile.bio || "Creator Portfolio";
  const items = portfolio.slice(0, 3);
  const topServices = services.slice(0, 2);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border bg-card shadow-xl",
        compact && "rotate-[-1deg]",
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <strong className="font-display truncate">{displayTitle}</strong>
        <span className="hidden sm:inline text-[10px] font-bold tracking-wider text-muted-foreground">
          ABOUT · WORK · SERVICES · CONTACT
        </span>
      </div>
      <div className="relative min-h-[190px] overflow-hidden sm:min-h-0 sm:aspect-[16/9]">
        <CreatorCover src={profile.cover} alt="Portfolio banner" />
        <div className="absolute inset-0 bg-primary/45" />
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-3.5 text-primary-foreground sm:p-7">
          {!compact && (
            <CreatorAvatar
              src={profile.photo}
              name={displayTitle}
              className="size-10 shrink-0 rounded-xl border-2 border-white/80 object-cover shadow sm:size-14"
            />
          )}
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-90">
              {profile.category.toUpperCase()} · {profile.location}
            </p>
            <h3
              className={cn(
                "mt-1 font-display truncate",
                compact ? "text-2xl" : "text-2xl sm:text-4xl",
              )}
            >
              {displayTitle}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-primary-foreground/85">{displayTagline}</p>
          </div>
        </div>
      </div>

      {!compact && profile.about && (
        <div className="border-b px-4 py-3 text-xs leading-5 text-muted-foreground">
          <p className="line-clamp-2">{profile.about}</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 p-3">
        {items.length > 0 ? (
          items.map((p) => {
            const mediaSrc = resolveMediaUrl(p.image) || p.image;
            return (
              <div key={p.id} className="overflow-hidden rounded-sm border bg-muted/40">
                {isVideoMedia(p) ? (
                  <video
                    src={mediaSrc}
                    muted
                    playsInline
                    className="aspect-square w-full bg-black object-cover"
                  />
                ) : (
                  <img src={mediaSrc} alt={p.title} className="aspect-square w-full object-cover" />
                )}
                {!compact && (
                  <p className="truncate px-1.5 py-1 text-[10px] font-semibold">{p.title}</p>
                )}
              </div>
            );
          })
        ) : (
          <div className="col-span-3 flex h-24 items-center justify-center rounded-sm border border-dashed text-xs text-muted-foreground">
            Add portfolio projects in the Portfolio tab to display them here
          </div>
        )}
      </div>

      {!compact && (topServices.length > 0 || externalUrlOverride) && (
        <div className="border-t bg-muted/20 px-4 py-3 space-y-2">
          {topServices.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {topServices.map((s) => (
                <span
                  key={s.id}
                  className="rounded-md border bg-card px-2.5 py-1 text-[11px] font-semibold"
                >
                  {s.name}
                  {s.price ? ` · ${formatMoney(s.price)}` : ""}
                </span>
              ))}
            </div>
          )}
          {externalUrlOverride?.trim() && (
            <p className="text-[11px] text-muted-foreground truncate">
              External Website:{" "}
              <span className="font-mono underline">{externalUrlOverride.trim()}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function MediaKitPage() {
  const { profile, loading, portfolio, socialAccounts, services, refreshProfile } =
    useCurrentCreator();
  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  if (loading && !profile.id) {
    return <WorkspacePageSkeleton />;
  }

  const cleanSlug = (profile.handle || "").replace(/^@/, "").trim();
  const checklistItems = [
    {
      label: "Profile & bio",
      ready: Boolean(profile.bio?.trim()) && Boolean(profile.photo),
      to: "/profile" as const,
    },
    {
      label: "Social statistics",
      ready: socialAccounts.length > 0,
      to: "/social-media" as const,
    },
    {
      label: "Audience insights",
      ready: socialAccounts.some((s) => (s.followers_count || 0) > 0),
      to: "/social-media" as const,
    },
    {
      label: "Portfolio highlights",
      ready: portfolio.length > 0,
      to: "/portfolio" as const,
    },
    {
      label: "Services",
      ready: services.length > 0,
      to: "/services" as const,
    },
    {
      label: "Collaborations",
      ready: Boolean(profile.preferences?.professional?.previous_collaborations?.trim()),
      to: "/profile" as const,
    },
    {
      label: "Contact information",
      ready: Boolean(profile.email?.trim()) && Boolean(profile.location?.trim()),
      to: "/profile" as const,
    },
  ];
  const readyCount = checklistItems.filter((item) => item.ready).length;

  const handleShare = () => {
    const url = profile.profileUrl
      ? profile.profileUrl.startsWith("http")
        ? profile.profileUrl
        : `${window.location.origin}${profile.profileUrl.startsWith("/") ? "" : "/"}${profile.profileUrl}`
      : typeof window !== "undefined"
        ? `${window.location.origin}/profile`
        : "";
    if (url && navigator?.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(url)
        .then(() => toast.success("Media kit share link copied to clipboard!"))
        .catch(() => toast.info(`Public Link: ${url}`));
    } else if (url) {
      toast.info(`Public Link: ${url}`);
    }
  };

  const handleDownloadPdf = async () => {
    if (!cleanSlug) {
      toast.error("Please set a profile handle before generating your PDF media kit.");
      return;
    }
    setDownloadingPdf(true);
    try {
      const res = await creatorApi.requestMediaKit(cleanSlug, {
        requester_name: profile.name || profile.displayName || cleanSlug,
        requester_email: profile.email || "creator@influencers.com",
        company_name: "Creator Self-Export",
      });
      const resolvedUrl = resolveMediaUrl(res.download_url);
      if (resolvedUrl) {
        const link = document.createElement("a");
        link.href = resolvedUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.download = `${cleanSlug}-media-kit.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        toast.success("PDF Media Kit generated!");
      } else {
        toast.success(res.detail || "Media kit PDF generated.");
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          "Could not generate PDF media kit. Ensure your profile is active.",
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePreview = () => {
    const el = document.getElementById("media-kit-preview-container");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
      toast.info("Showing live media kit preview");
    }
  };

  const handleGenerate = async () => {
    try {
      setGenerating(true);
      await refreshProfile();
      toast.success("Media kit refreshed with your latest metrics and portfolio!");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to refresh media kit data.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <PageTop label="A POLISHED INTRODUCTION FOR BRANDS">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handlePreview}>
            <Eye />
            Preview Media Kit
          </Button>
          <Button onClick={() => void handleGenerate()} disabled={generating}>
            <WandSparkles />
            {generating ? "Refreshing..." : "Refresh Media Kit"}
          </Button>
        </div>
      </PageTop>
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div id="media-kit-preview-container" className="min-w-0">
          <MediaKitPreview />
        </div>
        <div className="space-y-4">
          <FormSection title="Share your media kit" desc="Ready to share with brands">
            <Button className="w-full" onClick={handleShare}>
              <Share2 />
              Share Media Kit
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={downloadingPdf || !cleanSlug}
              onClick={() => void handleDownloadPdf()}
            >
              <Download />
              {downloadingPdf ? "Generating PDF..." : "Download PDF"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              onClick={() => window.print()}
            >
              <Printer className="size-3.5" />
              Print / Save via Browser
            </Button>
            {!cleanSlug && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Set a creator handle in{" "}
                <Link to="/profile" className="font-bold underline">
                  My Profile
                </Link>{" "}
                to enable server PDF export.
              </p>
            )}
          </FormSection>
          <FormSection title="Included sections" desc={`${readyCount} of 7 ready`}>
            {checklistItems.map((x) => (
              <div key={x.label} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2">
                  {x.ready ? (
                    <Check className="size-4 text-teal shrink-0" />
                  ) : (
                    <span className="size-2 mx-1 rounded-full bg-coral shrink-0" />
                  )}
                  <span className={x.ready ? "text-foreground" : "text-muted-foreground"}>
                    {x.label}
                  </span>
                </span>
                {!x.ready && (
                  <Link
                    to={x.to}
                    className="text-[11px] font-bold text-coral hover:underline shrink-0"
                  >
                    Add
                  </Link>
                )}
              </div>
            ))}
          </FormSection>
        </div>
      </div>
    </div>
  );
}

function MediaKitPreview() {
  const { profile, portfolio, socialAccounts, services } = useCurrentCreator();
  const totalReach = socialAccounts.reduce((sum, s) => sum + (s.followers_count || 0), 0);
  const reach = formatFollowers(totalReach);
  const engagement =
    socialAccounts.length > 0
      ? `${(
          socialAccounts.reduce((sum, s) => {
            const v =
              typeof s.engagement_rate === "string"
                ? parseFloat(s.engagement_rate)
                : s.engagement_rate;
            return sum + (isNaN(v) ? 0 : v);
          }, 0) / socialAccounts.length
        ).toFixed(1)}%`
      : "0.0%";
  const items = portfolio.slice(0, 3);
  const previousCollabs = profile.preferences?.professional?.previous_collaborations;

  return (
    <div className="creator-card overflow-hidden">
      <div className="grid md:min-h-[760px] md:grid-cols-[.75fr_1.25fr]">
        <div className="min-w-0 bg-primary p-7 text-primary-foreground">
          <p className="text-xs font-bold text-coral">MEDIA KIT</p>
          <CreatorAvatar
            src={profile.photo}
            name={profile.name}
            className="mt-10 aspect-[4/5] w-full rounded-md object-cover"
            fallbackClassName="text-5xl font-black"
          />
          <h2 className="mt-6 font-display text-4xl">{profile.name || "Creator"}</h2>
          <p className="mt-2 text-sm text-primary-foreground/60">{profile.category}</p>
          {(profile.location || profile.email || profile.profileUrl) && (
            <div className="mt-8 space-y-4 border-t border-primary-foreground/15 pt-6 text-xs">
              {profile.location && <p>{profile.location}</p>}
              {profile.email && <p className="break-all">{profile.email}</p>}
              {profile.profileUrl && <p className="break-all">{profile.profileUrl}</p>}
            </div>
          )}
        </div>
        <div className="min-w-0 p-6 sm:p-9">
          <Badge tone="coral">CREATOR</Badge>
          <h3 className="mt-5 font-display text-3xl">
            {profile.bio ||
              (profile.displayName
                ? `${profile.displayName}'s Creator Portfolio`
                : "Stories rooted in authentic community.")}
          </h3>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            {profile.about ||
              "Welcome to my creator media kit. Available for selected brand partnerships and sponsorships."}
          </p>
          <div className="mt-8 grid grid-cols-3 gap-2 border-y py-5 text-center">
            <div>
              <strong className="text-xl">{reach}</strong>
              <p className="text-[10px] text-muted-foreground">TOTAL REACH</p>
            </div>
            <div>
              <strong className="text-xl">{engagement}</strong>
              <p className="text-[10px] text-muted-foreground">AVG ENGAGEMENT</p>
            </div>
            <div>
              <strong className="text-xl">{services.length}</strong>
              <p className="text-[10px] text-muted-foreground">RATE PACKAGES</p>
            </div>
          </div>
          <h4 className="mt-8 text-xs font-black uppercase">Selected work</h4>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {items.length > 0 ? (
              items.map((p) => {
                const mediaSrc = resolveMediaUrl(p.image) || p.image;
                return isVideoMedia(p) ? (
                  <video
                    key={p.id}
                    src={mediaSrc}
                    muted
                    playsInline
                    className="aspect-[3/4] w-full rounded-sm bg-black object-cover"
                  />
                ) : (
                  <img
                    key={p.id}
                    src={mediaSrc}
                    alt={p.title}
                    className="aspect-[3/4] w-full rounded-sm object-cover"
                  />
                );
              })
            ) : (
              <div className="col-span-3 flex h-24 items-center justify-center rounded-sm border border-dashed text-xs text-muted-foreground">
                No portfolio items added yet.
              </div>
            )}
          </div>
          <h4 className="mt-8 text-xs font-black uppercase">Collaborations</h4>
          <p className="mt-3 text-sm text-muted-foreground">
            {previousCollabs || "Open for brand partnerships and sponsorships."}
          </p>
        </div>
      </div>
    </div>
  );
}

function OpportunityApplyModal({
  apply,
  onClose,
  onApplied,
}: {
  apply: WorkspaceOpportunityItem | null;
  onClose: () => void;
  onApplied?: () => void;
}) {
  const { profile } = useCurrentCreator();
  const pitchId = useId();
  const [pitch, setPitch] = useState("");
  const [fee, setFee] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (apply) {
      setPitch(generateOpportunityPitch(profile, apply, "creative"));
      setFee(String(apply.budget.min));
    }
  }, [apply, profile]);

  const handleGenerateAiPitch = (tone: PitchTone) => {
    if (!apply) return;
    const generated = generateOpportunityPitch(profile, apply, tone);
    setPitch(generated);
    toast.success(
      `Generated ${tone === "roi" ? "ROI-focused" : tone === "concise" ? "direct" : "creative"} pitch!`,
    );
  };

  const handleSubmit = async () => {
    if (!apply) return;
    const trimmedPitch = pitch.trim();
    if (trimmedPitch.length < 10) {
      toast.error("Pitch proposal must be at least 10 characters long.");
      return;
    }
    const feeNumber = Number(fee);
    if (!Number.isFinite(feeNumber) || feeNumber <= 0) {
      toast.error("Please enter a valid proposed fee greater than 0.");
      return;
    }
    setSubmitting(true);
    try {
      await creatorApi.applyOpportunity(apply.id, {
        proposed_fee_cents: Math.round(feeNumber * 100),
        pitch_text: trimmedPitch,
      });
      toast.success("Application successfully submitted to brand!");
      onApplied?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to submit application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const trimmedLen = pitch.trim().length;

  return (
    <Dialog open={!!apply} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {apply && (
          <>
            <DialogHeader>
              <DialogTitle>Apply to {apply.name}</DialogTitle>
              <DialogDescription>
                {apply.business} · {formatRange(apply.budget)} · {placeLabel(apply.place)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={pitchId} className="text-xs font-bold text-foreground">
                  Pitch Proposal
                </label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-2 text-[11px] font-bold text-coral hover:bg-coral-soft/50"
                    onClick={() => handleGenerateAiPitch("creative")}
                  >
                    <Sparkles className="size-3" /> Creative
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-2 text-[11px] font-bold text-teal hover:bg-teal-soft/50"
                    onClick={() => handleGenerateAiPitch("roi")}
                  >
                    <Sparkles className="size-3" /> ROI Focus
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px] font-bold text-muted-foreground hover:bg-muted"
                    onClick={() => handleGenerateAiPitch("concise")}
                  >
                    Concise
                  </Button>
                </div>
              </div>
              <Textarea
                id={pitchId}
                rows={5}
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
              />
              <p
                className={cn(
                  "text-right text-[10px]",
                  trimmedLen < 10 ? "font-semibold text-coral" : "text-muted-foreground",
                )}
              >
                {trimmedLen < 10
                  ? `${trimmedLen}/10 minimum characters`
                  : `${trimmedLen} characters`}
              </p>
            </div>
            <Labeled label={`Proposed fee (${apply.budget.currency})`}>
              <Input type="number" min={1} value={fee} onChange={(e) => setFee(e.target.value)} />
            </Labeled>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>
                Cancel
              </Button>
              <Button disabled={submitting} onClick={handleSubmit}>
                <Send /> {submitting ? "Sending..." : "Send application"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OpportunitiesPage({ initialApplyId }: { initialApplyId?: string } = {}) {
  const navigate = useNavigate();
  const {
    profile,
    opportunities,
    opportunitiesLoading,
    opportunitiesError,
    refreshOpportunities,
  } = useCurrentCreator();
  const [apply, setApply] = useState<WorkspaceOpportunityItem | null>(null);
  const [inspectOpportunity, setInspectOpportunity] = useState<WorkspaceOpportunityItem | null>(null);
  const [loadingApplyTarget, setLoadingApplyTarget] = useState(Boolean(initialApplyId));
  const [applyTargetMissing, setApplyTargetMissing] = useState(false);
  const [trustBrand, setTrustBrand] = useState<string | null>(null);
  const [pitchStudioOpen, setPitchStudioOpen] = useState(false);
  const [view, setView] = useState<"list" | "map" | "split">(() =>
    typeof window !== "undefined" && window.innerWidth < 1280 ? "list" : "split",
  );
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const [budgetTier, setBudgetTier] = useState("all");
  const [plat, setPlat] = useState("all");
  const [loc, setLoc] = useState<Place | null>(null);
  const [radius, setRadius] = useState(100);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      if (window.innerWidth < 1280) {
        setView((v) => (v === "split" ? "list" : v));
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!initialApplyId) {
      setLoadingApplyTarget(false);
      setApplyTargetMissing(false);
      return;
    }
    const target = opportunities.find((o) => o.id === initialApplyId);
    if (target) {
      setApply(target);
      setLoadingApplyTarget(false);
      setApplyTargetMissing(false);
      return;
    }
    if (opportunitiesLoading) {
      setLoadingApplyTarget(true);
      return;
    }
    let active = true;
    setLoadingApplyTarget(true);
    creatorApi
      .getOpportunities({ id: initialApplyId })
      .then((res: any) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.results || [];
        const item = list.find((x: any) => String(x.id) === initialApplyId);
        if (item) {
          const budgetNum =
            typeof item.budget === "number"
              ? item.budget
              : item.total_budget_cents
                ? item.total_budget_cents / 100
                : 500;
          setApply({
            id: String(item.id),
            name: item.title || item.name || "Campaign Opportunity",
            business: item.business || item.business_name || "Partner Brand",
            category: item.category || item.category_name || "General",
            place: {
              id: `loc_${item.id}`,
              name: item.location || item.location_text || "Remote",
              level: "city",
              country: "India",
              countryCode: "IN",
              lat: typeof item.lat === "number" ? item.lat : 9.9312,
              lng: typeof item.lng === "number" ? item.lng : 76.2673,
            },
            remote: !item.location_text,
            platform: item.platform || "Instagram",
            deliverables:
              item.deliverables || item.deliverables_spec || "Campaign deliverables",
            budget: {
              min: item.budget?.min ?? budgetNum,
              max: item.budget?.max ?? budgetNum,
              currency: item.currency || "INR",
            },
            deadline: item.deadline
              ? new Date(item.deadline).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })
              : "Open",
            creators: item.creators || item.creators_needed || 1,
            match: 95,
          });
          setApplyTargetMissing(false);
        } else {
          setApplyTargetMissing(true);
        }
      })
      .catch(() => {
        if (active) setApplyTargetMissing(true);
      })
      .finally(() => {
        if (active) setLoadingApplyTarget(false);
      });
    return () => {
      active = false;
    };
  }, [initialApplyId, opportunities, opportunitiesLoading]);

  const filterCurrency = opportunities[0]?.budget.currency || profile.currency || "INR";

  const results = useMemo(() => {
    return opportunities.filter((o) => {
      if (search.trim()) {
        const s = search.toLowerCase();
        const matchesText =
          o.name.toLowerCase().includes(s) ||
          o.business.toLowerCase().includes(s) ||
          (o.category && o.category.toLowerCase().includes(s)) ||
          (o.deliverables && o.deliverables.toLowerCase().includes(s));
        if (!matchesText) return false;
      }
      if (cat !== "all") {
        const cLower = cat.toLowerCase();
        const oCat = (o.category || "").toLowerCase();
        if (!oCat.includes(cLower) && !cLower.includes(oCat)) return false;
      }
      if (plat !== "all") {
        const pLower = plat.toLowerCase();
        const oPlat = (o.platform || "").toLowerCase();
        if (!oPlat.includes(pLower)) return false;
      }
      if (budgetTier === "under50k") {
        if (o.budget.max >= 50000) return false;
      } else if (budgetTier === "50k-200k") {
        if (o.budget.max < 50000 || o.budget.min > 200000) return false;
      } else if (budgetTier === "200k+") {
        if (o.budget.max < 200000) return false;
      }
      if (loc) {
        if (o.remote) return true;
        if (loc.level === "country") {
          if (o.place.countryCode !== loc.countryCode) return false;
        } else if (loc.level === "region") {
          if (o.place.region !== loc.region && o.place.countryCode !== loc.countryCode)
            return false;
        } else {
          if (distanceKm(loc, o.place) > radius) return false;
        }
      }
      return true;
    });
  }, [opportunities, search, cat, plat, budgetTier, loc, radius]);
  const markers = useMemo(
    () =>
      results.map((o) => ({
        id: o.id,
        lat: o.place.lat,
        lng: o.place.lng,
        title: o.name,
        subtitle: `${o.business} · ${placeLabel(o.place)}`,
      })),
    [results],
  );
  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (cat !== "all" ? 1 : 0) +
    (plat !== "all" ? 1 : 0) +
    (budgetTier !== "all" ? 1 : 0) +
    (loc ? 1 : 0);

  const resetFilters = () => {
    setSearch("");
    setCat("all");
    setPlat("all");
    setBudgetTier("all");
    setLoc(null);
    setRadius(100);
  };

  const handleCloseApplyModal = () => {
    setApply(null);
    if (initialApplyId) {
      void navigate({ to: "/opportunities" });
    }
  };

  const filters = (
    <div className="grid gap-3">
      <Labeled label="Search">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keywords, brand..."
            className="pl-8 text-xs h-9"
          />
        </div>
      </Labeled>
      <Labeled label="Location">
        <LocationSearch value={loc} onChange={setLoc} />
      </Labeled>
      {loc && (loc.level === "city" || loc.level === "area" || loc.level === "district") && (
        <Labeled label={`Radius · ${radius} km`}>
          <input
            type="range"
            min={5}
            max={500}
            step={5}
            value={radius}
            onChange={(e) => setRadius(+e.target.value)}
            className="accent-[var(--coral)]"
          />
        </Labeled>
      )}
      <Labeled label="Category">
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger>
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Labeled>
      <Labeled label="Platform">
        <Select value={plat} onValueChange={setPlat}>
          <SelectTrigger>
            <SelectValue placeholder="All platforms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All platforms</SelectItem>
            {socialPlatforms.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Labeled>
      <Labeled label="Budget">
        <Select value={budgetTier} onValueChange={setBudgetTier}>
          <SelectTrigger>
            <SelectValue placeholder="Any budget" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any budget</SelectItem>
            <SelectItem value="under50k">
              Under {formatMoney({ amount: 50000, currency: filterCurrency })}
            </SelectItem>
            <SelectItem value="50k-200k">
              {formatMoney({ amount: 50000, currency: filterCurrency })} –{" "}
              {formatMoney({ amount: 200000, currency: filterCurrency })}
            </SelectItem>
            <SelectItem value="200k+">
              {formatMoney({ amount: 200000, currency: filterCurrency })}+
            </SelectItem>
          </SelectContent>
        </Select>
      </Labeled>
      <Button variant="ghost" size="sm" onClick={resetFilters}>
        Reset filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
      </Button>
    </div>
  );
  const list = (
    <div
      className={cn(
        "grid gap-4 min-w-0",
        view === "split"
          ? "grid-cols-1 2xl:grid-cols-2 max-h-[calc(100vh-13rem)] overflow-y-auto pr-2 pb-10 scrollbar-thin"
          : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3",
      )}
    >
      {opportunitiesLoading && opportunities.length === 0 ? (
        Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-72 rounded-2xl" />
        ))
      ) : opportunitiesError && opportunities.length === 0 ? (
        <div className="creator-card col-span-full border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{opportunitiesError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshOpportunities()}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      ) : (
        <>
          {results.map((o) => (
            <div
              key={o.id}
              className={cn("rounded-2xl transition min-w-0", focus === o.id && "ring-2 ring-coral")}
            >
              <CampaignCard
                item={o}
                onView={() => setInspectOpportunity(o)}
                onApply={() => setApply(o)}
                onViewTrust={(b) => setTrustBrand(b)}
              />
            </div>
          ))}
          {!results.length && (
            <div className="creator-card col-span-full p-8 text-center text-sm text-muted-foreground space-y-3">
              <p>
                {opportunities.length === 0
                  ? "No open campaigns are available right now. Check back soon."
                  : "No opportunities match your active filters. Try a wider radius or reset your filters."}
              </p>
              {activeFilterCount > 0 && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div>
      <PageTop
        label="DISCOVER CAMPAIGNS WORLDWIDE"
        {...(initialApplyId ? { title: "Apply to campaign" } : {})}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 font-bold text-xs border-coral/40 text-coral hover:bg-coral-soft/40 cursor-pointer"
            onClick={() => setPitchStudioOpen(true)}
          >
            <Sparkles className="size-3.5" /> AI Pitch Studio
          </Button>
          <Badge tone="coral">
            <Sparkles className="size-3" />
            {results.length} MATCHES
          </Badge>
        </div>
      </PageTop>
      {initialApplyId && loadingApplyTarget && !apply && (
        <div className="mb-4 creator-card p-5 flex items-center gap-3 text-xs font-semibold text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-coral" />
          <span>Loading campaign application details...</span>
        </div>
      )}
      {initialApplyId && !loadingApplyTarget && applyTargetMissing && !apply && (
        <div className="mb-4 creator-card border-destructive/40 bg-destructive/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>This campaign could not be found or is no longer accepting applications.</span>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/opportunities">Browse all opportunities</Link>
          </Button>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            <TabsTrigger value="list">List</TabsTrigger>
            <TabsTrigger value="map">Map</TabsTrigger>
            <TabsTrigger value="split" className="hidden xl:inline-flex">
              Split
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="lg:hidden gap-1.5" onClick={() => setFiltersOpen(true)}>
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-coral px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="creator-card hidden h-fit p-4 lg:block">{filters}</aside>
        <div
          className={cn(
            "grid gap-6 min-w-0",
            view === "split" && "xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
          )}
        >
          {view !== "list" && (
            <div
              className={cn(
                "creator-card overflow-hidden p-0 min-w-0",
                view === "split" && "xl:sticky xl:top-24 xl:self-start",
              )}
            >
              <Suspense
                fallback={
                  <div className="h-[320px] w-full animate-pulse bg-muted sm:h-[420px] lg:h-[560px]" />
                }
              >
                <LazyWorldMap
                  markers={markers}
                  center={loc}
                  radiusKm={
                    loc && loc.level !== "country" && loc.level !== "region" ? radius : undefined
                  }
                  onSelect={setFocus}
                  className="h-[320px] w-full sm:h-[420px] lg:h-[560px]"
                />
              </Suspense>
            </div>
          )}
          {view !== "map" && list}
          {view === "map" &&
            focus &&
            (() => {
              const o = results.find((r) => r.id === focus);
              return (
                o && (
                  <CampaignCard
                    item={o}
                    onView={() => setInspectOpportunity(o)}
                    onApply={() => setApply(o)}
                    onViewTrust={(b) => setTrustBrand(b)}
                  />
                )
              );
            })()}
        </div>
      </div>
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Search any country, region, city or area.</SheetDescription>
          </SheetHeader>
          <div className="p-4">{filters}</div>
        </SheetContent>
      </Sheet>
      <Dialog
        open={!!inspectOpportunity}
        onOpenChange={(o) => !o && setInspectOpportunity(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {inspectOpportunity && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge tone="coral">{inspectOpportunity.match}% MATCH</Badge>
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">
                    {inspectOpportunity.category}
                  </span>
                </div>
                <DialogTitle className="mt-2 font-display text-2xl">
                  {inspectOpportunity.name}
                </DialogTitle>
                <DialogDescription>
                  {inspectOpportunity.business} · {placeLabel(inspectOpportunity.place)}
                  {inspectOpportunity.remote ? " · Remote OK" : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Budget</p>
                    <strong className="text-sm">{formatRange(inspectOpportunity.budget)}</strong>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Deadline</p>
                    <strong className="text-sm">{inspectOpportunity.deadline}</strong>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Platform</p>
                    <strong>{inspectOpportunity.platform}</strong>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Creators Needed</p>
                    <strong>{inspectOpportunity.creators}</strong>
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">
                    Deliverables
                  </p>
                  <p className="text-sm leading-relaxed text-foreground">
                    {inspectOpportunity.deliverables}
                  </p>
                </div>
              </div>
              <DialogFooter className="flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    const b = inspectOpportunity.business;
                    setInspectOpportunity(null);
                    setTrustBrand(b);
                  }}
                >
                  Brand Reviews
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInspectOpportunity(null)}
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const target = inspectOpportunity;
                    setInspectOpportunity(null);
                    setApply(target);
                  }}
                >
                  <Send className="size-3.5" /> Apply to Campaign
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      <OpportunityApplyModal
        apply={apply}
        onClose={handleCloseApplyModal}
        onApplied={() => void refreshOpportunities()}
      />
      <BrandTrustDialog
        brandName={trustBrand || ""}
        open={!!trustBrand}
        onOpenChange={(o) => !o && setTrustBrand(null)}
      />
      <AiPitchDrawer open={pitchStudioOpen} onOpenChange={setPitchStudioOpen} />
    </div>
  );
}

function CampaignCard({
  item,
  onView,
  onApply,
  onViewTrust,
}: {
  item: WorkspaceOpportunityItem;
  onView?: () => void;
  onApply: () => void;
  onViewTrust?: (business: string) => void;
}) {
  const rep = getBrandReputation(item.business);
  const hasRating = rep.reviewCount > 0 && rep.rating !== null;
  return (
    <div className="creator-card flex flex-col justify-between p-5 min-w-0">
      <div>
        {Boolean(item.cover_image_url || item.image) && (
          <div className="relative -mx-5 -mt-5 mb-4 h-36 overflow-hidden rounded-t-[calc(var(--radius)-1px)] bg-muted">
            <img
              src={item.cover_image_url || item.image}
              alt={item.name}
              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onViewTrust?.(item.business);
              }}
              className="absolute bottom-2 left-3 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs flex items-center gap-1 hover:bg-black transition cursor-pointer"
              title="Click to view brand reviews"
            >
              <span>{item.business}</span>
              {hasRating && (
                <>
                  <Star className="size-2.5 fill-amber-400 text-amber-400" />
                  <span className="text-amber-400">{rep.rating}</span>
                </>
              )}
            </button>
          </div>
        )}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onViewTrust?.(item.business)}
            className="grid size-11 place-items-center rounded-xl bg-teal-soft font-display text-xl text-teal shrink-0 hover:ring-2 hover:ring-teal transition cursor-pointer"
            title="View brand profile"
          >
            {item.business.charAt(0)}
          </button>
          <Badge tone="coral" className="shrink-0">
            {item.match}% MATCH
          </Badge>
        </div>
        <p className="mt-3 truncate text-[11px] font-bold uppercase text-coral">
          {item.category} · {placeLabel(item.place)}
          {item.remote ? " · Remote OK" : ""}
        </p>
        <h3 className="mt-1 font-extrabold text-base sm:text-lg leading-snug line-clamp-2">
          {item.name}
        </h3>
        <div className="flex items-center justify-between gap-2 mt-1">
          <p className="truncate text-xs text-muted-foreground">{item.business}</p>
          {onViewTrust && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onViewTrust(item.business);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-500 hover:text-amber-600 transition hover:underline shrink-0 cursor-pointer"
              title="View brand reviews"
            >
              <Star className="size-3 fill-amber-500 text-amber-500" />
              <span>{hasRating ? rep.rating : "Reviews"}</span>
              {hasRating && (
                <span className="text-[10px] text-teal font-semibold">({rep.reviewCount})</span>
              )}
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-y border-border/60 py-3 text-xs">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground uppercase font-medium">Deliverables</p>
            <strong className="line-clamp-1 text-foreground" title={item.deliverables}>
              {item.deliverables}
            </strong>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground uppercase font-medium">Budget</p>
            <strong className="text-foreground">{formatRange(item.budget)}</strong>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground uppercase font-medium">Platform</p>
            <strong className="truncate block text-foreground">{item.platform}</strong>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground uppercase font-medium">Deadline</p>
            <strong className="text-foreground">{item.deadline}</strong>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 min-w-[110px] rounded-xl text-xs"
          onClick={onView || onApply}
        >
          View Opportunity
        </Button>
        <Button
          size="sm"
          className="flex-1 min-w-[80px] rounded-xl text-xs font-semibold"
          onClick={onApply}
        >
          Apply
        </Button>
      </div>
    </div>
  );
}

function SettingsPage() {
  const navigate = useNavigate();
  const { profile, loading, refreshProfile } = useCurrentCreator();
  const [activeTab, setActiveTab] = useState("Account");

  // Account details state
  const [name, setName] = useState(profile.name || profile.displayName || "");
  const [savingAccount, setSavingAccount] = useState(false);

  // Profile visibility state
  const [pubProfile, setPubProfile] = useState<boolean>(
    profile.preferences?.visibility?.public ?? true,
  );
  const [showInsights, setShowInsights] = useState<boolean>(
    profile.preferences?.visibility?.insights ?? true,
  );
  const [showPrices, setShowPrices] = useState<boolean>(
    profile.preferences?.visibility?.prices ?? false,
  );
  const [savingVisibility, setSavingVisibility] = useState(false);

  // Region & Language state
  const [currency, setCurrency] = useState(profile.currency || "USD");
  const [language, setLanguage] = useState(profile.preferences?.regional?.language || "en");
  const [timezone, setTimezone] = useState(
    profile.timezone || profile.preferences?.regional?.timezone || "UTC",
  );
  const [savingRegion, setSavingRegion] = useState(false);

  // Notification preferences state
  const [notifInquiries, setNotifInquiries] = useState<boolean>(
    profile.preferences?.notifications?.inquiries ?? true,
  );
  const [notifCampaigns, setNotifCampaigns] = useState<boolean>(
    profile.preferences?.notifications?.campaigns ?? true,
  );
  const [notifDigest, setNotifDigest] = useState<boolean>(
    profile.preferences?.notifications?.digest ?? true,
  );
  const [savingNotifs, setSavingNotifs] = useState(false);

  // Security state
  const [mfaEnabled, setMfaEnabled] = useState(!!profile.mfa_enabled);
  const [togglingMfa, setTogglingMfa] = useState(false);
  const [confirmDisableMfa, setConfirmDisableMfa] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwFields, setShowPwFields] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  // Danger zone state
  const [danger, setDanger] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePw, setShowDeletePw] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sync state when profile loads
  useEffect(() => {
    if (profile.name || profile.displayName) setName(profile.name || profile.displayName);
    if (profile.currency) setCurrency(profile.currency);
    if (profile.mfa_enabled !== undefined) setMfaEnabled(profile.mfa_enabled);
    if (profile.preferences?.visibility) {
      if (profile.preferences.visibility.public !== undefined)
        setPubProfile(profile.preferences.visibility.public);
      if (profile.preferences.visibility.insights !== undefined)
        setShowInsights(profile.preferences.visibility.insights);
      if (profile.preferences.visibility.prices !== undefined)
        setShowPrices(profile.preferences.visibility.prices);
    }
    if (profile.preferences?.regional) {
      if (profile.preferences.regional.language) setLanguage(profile.preferences.regional.language);
      if (profile.preferences.regional.timezone) setTimezone(profile.preferences.regional.timezone);
    }
    if (profile.preferences?.notifications) {
      if (profile.preferences.notifications.inquiries !== undefined)
        setNotifInquiries(profile.preferences.notifications.inquiries);
      if (profile.preferences.notifications.campaigns !== undefined)
        setNotifCampaigns(profile.preferences.notifications.campaigns);
      if (profile.preferences.notifications.digest !== undefined)
        setNotifDigest(profile.preferences.notifications.digest);
    }
  }, [profile]);

  const handleSaveAccount = async () => {
    if (!name.trim()) {
      toast.error("Display name cannot be empty");
      return;
    }
    try {
      setSavingAccount(true);
      await creatorApi.updateProfile({ name: name.trim(), display_name: name.trim() });
      await refreshProfile();
      toast.success("Account settings updated successfully!");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save account settings");
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSaveVisibility = async () => {
    try {
      setSavingVisibility(true);
      await creatorApi.updateProfile({
        preferences: {
          visibility: {
            public: pubProfile,
            insights: showInsights,
            prices: showPrices,
          },
        },
      });
      await refreshProfile();
      toast.success("Profile visibility preferences saved!");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to update visibility preferences");
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleSaveRegion = async () => {
    try {
      setSavingRegion(true);
      await creatorApi.updateProfile({
        currency,
        preferences: {
          regional: {
            language,
            timezone,
          },
        },
      });
      await refreshProfile();
      toast.success("Regional preferences saved successfully!");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save regional preferences");
    } finally {
      setSavingRegion(false);
    }
  };

  const handleSaveNotifs = async () => {
    try {
      setSavingNotifs(true);
      await creatorApi.updateProfile({
        preferences: {
          notifications: {
            inquiries: notifInquiries,
            campaigns: notifCampaigns,
            digest: notifDigest,
          },
        },
      });
      await refreshProfile();
      toast.success("Notification preferences updated!");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save notification preferences");
    } finally {
      setSavingNotifs(false);
    }
  };

  const executeToggleMfa = async () => {
    try {
      setTogglingMfa(true);
      const res = await creatorApi.toggleMfa(!mfaEnabled);
      setMfaEnabled(res.mfa_enabled);
      setConfirmDisableMfa(false);
      toast.success(
        res.detail || `Two-step verification ${res.mfa_enabled ? "enabled" : "disabled"}`,
      );
      await refreshProfile();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to toggle two-step verification");
    } finally {
      setTogglingMfa(false);
    }
  };

  const handleToggleMfa = () => {
    if (mfaEnabled) {
      setConfirmDisableMfa(true);
      return;
    }
    void executeToggleMfa();
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error("Please enter your current password");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    try {
      setChangingPw(true);
      await creatorApi.changePassword(currentPassword, newPassword);
      toast.success("Password changed successfully! Keep your credentials safe.");
      setPwModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      const msg =
        e?.response?.data?.detail ||
        e?.response?.data?.current_password?.[0] ||
        e?.response?.data?.new_password?.[0] ||
        "Failed to change password";
      toast.error(msg);
    } finally {
      setChangingPw(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      toast.error("Please enter your password to confirm account deletion");
      return;
    }

    try {
      setDeleting(true);
      await creatorApi.deleteAccount(deletePassword);
      toast.success("Your creator account has been deleted. Logging out...");
      setDanger(false);
      await authService.logout();
      void navigate({ to: "/login", replace: true });
    } catch (e: any) {
      toast.error(
        e?.response?.data?.detail ||
          e?.response?.data?.password?.[0] ||
          "Password verification failed",
      );
    } finally {
      setDeleting(false);
    }
  };

  const tabs = [
    "Account",
    "Profile visibility",
    "Region & language",
    "Notifications",
    "Security",
    "Danger zone",
  ];

  if (loading && !profile.id) {
    return <WorkspacePageSkeleton />;
  }

  return (
    <div>
      <PageTop label="MAKE THE WORKSPACE YOURS" />
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="creator-card min-w-0 h-fit p-2 overflow-x-auto">
          <div className="flex gap-1 lg:flex-col" role="tablist" aria-label="Settings sections">
            {tabs.map((tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "shrink-0 rounded-md px-3 py-2.5 text-left text-xs font-bold transition lg:w-full",
                  activeTab === tab ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {activeTab === "Account" && (
            <FormSection title="Account" desc="Your creator account details.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Labeled label="Display Name">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your public name"
                  />
                </Labeled>
                <Labeled label="Email (Primary Credential)">
                  <Input value={profile.email} disabled className="bg-muted cursor-not-allowed" />
                  <span className="text-[11px] font-normal text-muted-foreground">
                    Primary sign-in email is locked for account security.
                  </span>
                </Labeled>
              </div>
              <Button disabled={savingAccount} onClick={handleSaveAccount}>
                <Check />
                {savingAccount ? "Saving..." : "Save account"}
              </Button>
            </FormSection>
          )}

          {activeTab === "Profile visibility" && (
            <FormSection
              title="Profile visibility"
              desc="Control what potential collaborators and brand sponsors can discover."
            >
              <SettingToggle
                title="Public creator profile"
                desc="Show your profile in marketplace search and brand discovery."
                checked={pubProfile}
                onChange={setPubProfile}
              />
              <SettingToggle
                title="Show audience insights"
                desc="Share summary demographics with verified brands."
                checked={showInsights}
                onChange={setShowInsights}
              />
              <SettingToggle
                title="Show starting prices"
                desc="Display bookable rate card starting pricing on your public profile."
                checked={showPrices}
                onChange={setShowPrices}
              />
              <Button disabled={savingVisibility} onClick={handleSaveVisibility}>
                <Check />
                {savingVisibility ? "Saving..." : "Save visibility"}
              </Button>
            </FormSection>
          )}

          {activeTab === "Region & language" && (
            <FormSection
              title="Region & language"
              desc="Currency, language and timezone apply across your workspace, website and media kit."
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <Labeled label="Currency">
                  <CurrencySelect value={currency} onValueChange={setCurrency} />
                </Labeled>
                <Labeled label="Interface language">
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((l) => (
                        <SelectItem key={l.code} value={l.code}>
                          {l.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Labeled>
                <Labeled label="Timezone">
                  <Select value={timezone} onValueChange={setTimezone}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Labeled>
              </div>
              <Button disabled={savingRegion} onClick={handleSaveRegion}>
                <Check />
                {savingRegion ? "Saving..." : "Save preferences"}
              </Button>
            </FormSection>
          )}

          {activeTab === "Notifications" && (
            <FormSection
              title="Notification preferences"
              desc="Choose what deserves your attention."
            >
              <SettingToggle
                title="New collaboration inquiries"
                desc="Instant email and push notifications for inbound brand briefs."
                checked={notifInquiries}
                onChange={setNotifInquiries}
              />
              <SettingToggle
                title="Campaign invitations"
                desc="Receive notifications for opportunities matched above 80%."
                checked={notifCampaigns}
                onChange={setNotifCampaigns}
              />
              <SettingToggle
                title="Weekly performance digest"
                desc="A concise analytics report delivered every Monday."
                checked={notifDigest}
                onChange={setNotifDigest}
              />
              <Button disabled={savingNotifs} onClick={handleSaveNotifs}>
                <Check />
                {savingNotifs ? "Saving..." : "Save notifications"}
              </Button>
            </FormSection>
          )}

          {activeTab === "Security" && (
            <FormSection
              title="Security"
              desc="Keep your workspace protected with two-step verification and strong credentials."
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold">Two-step verification</p>
                    <Badge tone={mfaEnabled ? "teal" : "neutral"}>
                      {mfaEnabled ? "ENABLED" : "DISABLED"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Add an extra layer of account authentication security.
                  </p>
                </div>
                <Button
                  variant={mfaEnabled ? "outline" : "default"}
                  disabled={togglingMfa}
                  onClick={handleToggleMfa}
                >
                  <ShieldCheck className="size-4" />
                  {togglingMfa ? "Updating..." : mfaEnabled ? "Turn off MFA" : "Enable MFA"}
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div>
                  <p className="text-sm font-bold">Password & authentication</p>
                  <p className="text-xs text-muted-foreground">
                    Update your master account login credentials.
                  </p>
                </div>
                <Button variant="outline" onClick={() => setPwModalOpen(true)}>
                  <KeyRound className="size-4" />
                  Change password
                </Button>
              </div>
            </FormSection>
          )}

          {activeTab === "Danger zone" && (
            <section className="creator-card border-destructive/30 p-6">
              <h3 className="font-extrabold text-destructive">Danger zone</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Permanently delete your creator workspace, profile, portfolio, and content.
              </p>
              <Button variant="destructive" className="mt-5" onClick={() => setDanger(true)}>
                <Trash2 />
                Delete account
              </Button>
            </section>
          )}
        </div>
      </div>

      {/* Confirm Disable MFA Dialog */}
      <Dialog open={confirmDisableMfa} onOpenChange={setConfirmDisableMfa}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Turn off two-step verification?</DialogTitle>
            <DialogDescription>
              Disabling two-step verification removes the email code check when signing in from new
              devices. Are you sure you want to turn off MFA?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={togglingMfa}
              onClick={() => setConfirmDisableMfa(false)}
            >
              Keep MFA Enabled
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={togglingMfa}
              onClick={() => void executeToggleMfa()}
            >
              {togglingMfa ? "Updating..." : "Turn off MFA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog
        open={pwModalOpen}
        onOpenChange={(open) => {
          setPwModalOpen(open);
          if (!open) {
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setShowPwFields(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change your password</DialogTitle>
            <DialogDescription>
              Enter your current password and choose a secure new password.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <Labeled label="Current password">
              <div className="relative">
                <Input
                  type={showPwFields ? "text" : "password"}
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwFields((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPwFields ? "Hide passwords" : "Show passwords"}
                >
                  {showPwFields ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Labeled>
            <Labeled label="New password (min 8 characters)">
              <Input
                type={showPwFields ? "text" : "password"}
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Labeled>
            <Labeled label="Confirm new password">
              <Input
                type={showPwFields ? "text" : "password"}
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </Labeled>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwModalOpen(false)} disabled={changingPw}>
              Cancel
            </Button>
            <Button onClick={handleChangePassword} disabled={changingPw}>
              {changingPw ? "Updating..." : "Update password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Danger Zone Account Deletion Confirmation Dialog */}
      <Dialog
        open={danger}
        onOpenChange={(open) => {
          setDanger(open);
          if (!open) {
            setDeletePassword("");
            setShowDeletePw(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">
              Permanently delete your creator account?
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. All your portfolio media, rate cards, custom domain
              mappings, and conversation history will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Labeled label="Enter your password to authorize deletion">
              <div className="relative">
                <Input
                  type={showDeletePw ? "text" : "password"}
                  placeholder="Enter your current password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowDeletePw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showDeletePw ? "Hide password" : "Show password"}
                >
                  {showDeletePw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Labeled>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDanger(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleting}>
              {deleting ? "Deleting account..." : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingToggle({
  title,
  desc,
  checked = false,
  onChange,
}: {
  title: string;
  desc: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
}) {
  const switchId = useId();
  return (
    <div className="flex items-center justify-between gap-4 border-b pb-4 last:border-0 last:pb-0">
      <label htmlFor={switchId} className="min-w-0 cursor-pointer">
        <p className="text-sm font-bold">{title}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </label>
      <Switch
        id={switchId}
        checked={checked}
        {...(onChange !== undefined ? { onCheckedChange: onChange } : {})}
      />
    </div>
  );
}

function LocationSearch({
  value,
  onChange,
  placeholder = "Search any city, region or country…",
}: {
  value: Place | null;
  onChange: (p: Place | null) => void;
  placeholder?: string;
}) {
  const listboxId = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [apiPlaces, setApiPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q || !q.trim()) {
      setApiPlaces([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const results = await creatorApi.searchLocations(q.trim());
        if (active && Array.isArray(results)) {
          const mapped: Place[] = results.map((loc: any) => ({
            id: loc.id,
            name: loc.name,
            level: (loc.type ? loc.type.toLowerCase() : "city") as Place["level"],
            country: loc.country_code === "IN" ? "India" : loc.country_code || "India",
            countryCode: loc.country_code || "IN",
            region: loc.parent_name || undefined,
            lat: loc.latitude ? parseFloat(loc.latitude) : 0,
            lng: loc.longitude ? parseFloat(loc.longitude) : 0,
          }));
          setApiPlaces(mapped);
        }
      } catch {
        if (active) setApiPlaces([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q]);

  const combinedPlaces = useMemo(() => {
    const staticRes = searchPlaces(q);
    const seen = new Set<string>();
    const list: Place[] = [];
    for (const p of apiPlaces) {
      const key = `${p.name.toLowerCase()}_${p.region?.toLowerCase() || ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(p);
      }
    }
    for (const p of staticRes) {
      const key = `${p.name.toLowerCase()}_${p.region?.toLowerCase() || ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(p);
      }
    }
    return list;
  }, [apiPlaces, q]);

  const customPlace = useMemo<Place | null>(() => {
    const trimmed = q.trim();
    if (!trimmed) return null;
    const hasExact = combinedPlaces.some((p) => p.name.toLowerCase() === trimmed.toLowerCase());
    if (hasExact) return null;
    return {
      id: `loc_custom_${trimmed}`,
      name: trimmed,
      level: "city",
      country: "India",
      countryCode: "IN",
      lat: 0,
      lng: 0,
    };
  }, [q, combinedPlaces]);

  const handleSelect = (p: Place) => {
    onChange(p);
    setQ("");
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (combinedPlaces.length > 0 && combinedPlaces[0]) {
        handleSelect(combinedPlaces[0]);
      } else if (customPlace) {
        handleSelect(customPlace);
      }
    }
  };

  return (
    <div className="relative">
      {value ? (
        <div className="flex h-9 items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 text-xs">
          <span className="truncate">
            <MapPin className="mr-1 inline size-3" />
            {placeLabel(value)}
          </span>
          <button
            type="button"
            className="font-bold text-muted-foreground hover:text-foreground"
            onClick={() => onChange(null)}
            aria-label="Clear location"
          >
            ×
          </button>
        </div>
      ) : (
        <Input
          value={q}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open && (combinedPlaces.length > 0 || Boolean(customPlace) || loading)}
          aria-autocomplete="list"
          aria-controls={listboxId}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          onKeyDown={handleKeyDown}
        />
      )}
      {open && !value && (combinedPlaces.length > 0 || customPlace || loading) && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-[1000] mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-popover shadow-lg"
        >
          {loading && combinedPlaces.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted-foreground">Searching locations…</div>
          )}
          {combinedPlaces.map((p) => (
            <button
              type="button"
              role="option"
              aria-selected={false}
              key={p.id}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(p)}
            >
              <span className="truncate">{placeLabel(p)}</span>
              <span className="shrink-0 text-[10px] text-muted-foreground">
                {levelLabel[p.level]?.split(" /")[0] || p.level}
              </span>
            </button>
          ))}
          {customPlace && (
            <button
              type="button"
              role="option"
              aria-selected={false}
              className="flex w-full items-center justify-between gap-2 border-t px-3 py-2 text-left text-xs text-primary hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(customPlace)}
            >
              <span className="truncate">
                <MapPin className="mr-1 inline size-3" /> Use &ldquo;{customPlace.name}&rdquo;
              </span>
              <span className="shrink-0 text-[10px] text-muted-foreground">Custom</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function CurrencySelect({
  defaultValue,
  value,
  onValueChange,
}: { defaultValue?: string; value?: string; onValueChange?: (v: string) => void } = {}) {
  const { profile } = useCurrentCreator();
  return (
    <Select
      defaultValue={defaultValue || profile.currency || "USD"}
      {...(value !== undefined ? { value } : {})}
      {...(onValueChange !== undefined ? { onValueChange } : {})}
    >
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {currencies.map((c) => (
          <SelectItem key={c.code} value={c.code}>
            {c.code} · {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
function CategoryPicker({
  initialCategories,
  categories: controlledCategories,
  onChange,
}: {
  initialCategories?: string[];
  categories?: string[];
  onChange?: (cats: string[]) => void;
} = {}) {
  const { profile } = useCurrentCreator();
  const [internalSel, setInternalSel] = useState<string[]>(
    initialCategories ?? profile.categories ?? ["Lifestyle"],
  );
  const sel = controlledCategories !== undefined ? controlledCategories : internalSel;

  const toggle = (c: string) => {
    const next = sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c];
    if (controlledCategories === undefined) {
      setInternalSel(next);
    }
    onChange?.(next);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((c) => (
        <button
          type="button"
          aria-pressed={sel.includes(c)}
          key={c}
          onClick={() => toggle(c)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-bold transition",
            sel.includes(c)
              ? "border-primary bg-primary text-primary-foreground"
              : "hover:bg-muted",
          )}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
function toPlaceFromString(loc: string | undefined): Place | null {
  if (!loc || loc === "Remote / Worldwide") return null;
  const m = searchPlaces(loc);
  const match = m[0];
  if (match) return match;
  const parts = loc.split(",").map((s) => s.trim());
  return {
    id: `loc_${loc}`,
    name: parts[0] || loc,
    ...(parts[1] ? { region: parts[1] } : {}),
    level: "city",
    country: parts[2] || "India",
    countryCode: "IN",
    lat: 0,
    lng: 0,
  };
}

function LocationSection({
  locationStr,
  onLocationChange,
  currentLocationStr,
  onCurrentLocationChange,
  remoteAvailable,
  onRemoteChange,
  travelAvailable,
  onTravelChange,
  serviceAreasList,
  onServiceAreasChange,
}: {
  locationStr?: string;
  onLocationChange?: (loc: string) => void;
  currentLocationStr?: string;
  onCurrentLocationChange?: (loc: string) => void;
  remoteAvailable?: boolean;
  onRemoteChange?: (val: boolean) => void;
  travelAvailable?: boolean;
  onTravelChange?: (val: boolean) => void;
  serviceAreasList?: string[];
  onServiceAreasChange?: (areas: string[]) => void;
} = {}) {
  const { profile } = useCurrentCreator();
  const loc = locationStr !== undefined ? locationStr : profile.location;
  const currLoc = currentLocationStr !== undefined ? currentLocationStr : profile.currentLocation;
  const initPlace = useMemo<Place | null>(() => toPlaceFromString(loc), [loc]);
  const initCurrentPlace = useMemo<Place | null>(() => toPlaceFromString(currLoc), [currLoc]);
  const [primary, setPrimary] = useState<Place | null>(initPlace);
  const [current, setCurrent] = useState<Place | null>(initCurrentPlace);
  const [internalAreas, setInternalAreas] = useState<Place[]>([]);
  const [internalRemote, setInternalRemote] = useState(profile.remoteAvailable);
  const [internalTravel, setInternalTravel] = useState(profile.travelAvailable);

  const remote = remoteAvailable !== undefined ? remoteAvailable : internalRemote;
  const travel = travelAvailable !== undefined ? travelAvailable : internalTravel;
  const areas: Place[] = useMemo(() => {
    if (serviceAreasList !== undefined) {
      return serviceAreasList.map((name, idx) => ({
        id: `area_${idx}_${name}`,
        name,
        level: "city" as const,
        country: "",
        countryCode: "",
        lat: 0,
        lng: 0,
      }));
    }
    return internalAreas;
  }, [serviceAreasList, internalAreas]);

  useEffect(() => {
    setPrimary(initPlace);
  }, [initPlace]);

  useEffect(() => {
    setCurrent(initCurrentPlace);
  }, [initCurrentPlace]);

  const handlePrimaryChange = (p: Place | null) => {
    setPrimary(p);
    onLocationChange?.(p ? placeLabel(p) : "Remote / Worldwide");
  };

  const handleCurrentChange = (p: Place | null) => {
    setCurrent(p);
    onCurrentLocationChange?.(p ? placeLabel(p) : "");
  };

  const handleAddArea = (p: Place | null) => {
    if (!p) return;
    const label = placeLabel(p);
    if (serviceAreasList !== undefined && onServiceAreasChange) {
      if (!serviceAreasList.includes(label)) {
        onServiceAreasChange([...serviceAreasList, label]);
      }
    } else {
      setInternalAreas((x) => (x.some((y) => y.id === p.id) ? x : [...x, p]));
    }
  };

  const handleRemoveArea = (area: Place) => {
    if (serviceAreasList !== undefined && onServiceAreasChange) {
      onServiceAreasChange(serviceAreasList.filter((name) => name !== area.name));
    } else {
      setInternalAreas((x) => x.filter((y) => y.id !== area.id));
    }
  };

  return (
    <FormSection
      title="Locations & availability"
      desc="Works for any country — brands anywhere can find you by where you are and where you’ll work."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Primary location">
          <LocationSearch value={primary} onChange={handlePrimaryChange} />
        </Labeled>
        <Labeled label="Current location">
          <LocationSearch value={current} onChange={handleCurrentChange} />
        </Labeled>
      </div>
      <div>
        <p className="mb-2 text-xs font-bold">Available for</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {areas.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-3 py-1 text-xs font-bold text-teal"
            >
              {a.name}
              <button
                type="button"
                aria-label={`Remove ${a.name}`}
                onClick={() => handleRemoveArea(a)}
              >
                ×
              </button>
            </span>
          ))}
          {remote && (
            <span className="rounded-full bg-coral-soft px-3 py-1 text-xs font-bold text-coral">
              Remote / Worldwide
            </span>
          )}
        </div>
        <LocationSearch
          value={null}
          placeholder="Add a city or country you’ll work in…"
          onChange={handleAddArea}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SettingToggle
          title="Remote collaborations"
          desc="Accept briefs from anywhere."
          checked={remote}
          onChange={(v) => {
            if (onRemoteChange) onRemoteChange(v);
            else setInternalRemote(v);
          }}
        />
        <SettingToggle
          title="Open to travel"
          desc="Brands can invite you on location."
          checked={travel}
          onChange={(v) => {
            if (onTravelChange) onTravelChange(v);
            else setInternalTravel(v);
          }}
        />
      </div>
    </FormSection>
  );
}
