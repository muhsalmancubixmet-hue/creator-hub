import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { creatorApi, type CreatorWebsiteData, type SocialAccountItem } from "@/lib/creator-api";
import { authService } from "@/lib/auth-service";
import { getBackendOrigin, getMarketplaceUrl } from "@/lib/env";
import { cn } from "@/lib/utils";

export interface CreatorPreferences {
  visibility?: {
    public?: boolean;
    insights?: boolean;
    prices?: boolean;
  };
  regional?: {
    language?: string;
    timezone?: string;
  };
  notifications?: {
    inquiries?: boolean;
    campaigns?: boolean;
    digest?: boolean;
  };
  professional?: {
    creator_type?: string;
    experience?: string;
    previous_collaborations?: string;
    achievements?: string;
  };
  availability?: {
    service_areas?: string[];
  };
}

export interface CreatorProfileData {
  id: string;
  name: string;
  displayName: string;
  handle: string;
  email: string;
  photo?: string | null;
  cover?: string | null;
  bio: string;
  about: string;
  location: string;
  currentLocation: string;
  remoteAvailable: boolean;
  travelAvailable: boolean;
  category: string;
  categories: string[];
  completion: number;
  verified: boolean;
  currency: string;
  creatorType: string;
  languageCodes: string[];
  timezone: string;
  profileUrl: string;
  websiteUrl: string;
  websiteStatus?: string;
  views_count?: number;
  mfa_enabled?: boolean;
  preferences?: CreatorPreferences;
}

export interface WorkspacePortfolioItem {
  id: string;
  title: string;
  category: string;
  brand: string;
  date: string;
  image: string;
  mediaType: string;
  format: string;
  views: string;
  order: number;
  tags: string[];
  description?: string;
}

export interface WorkspaceServiceItem {
  id: string;
  name: string;
  description: string;
  price: { amount: number; currency: string } | null;
  isContactForPrice: boolean;
  currency: string;
  deliverables: string;
  turnaround: string;
  turnaroundDays: number;
  active: boolean;
}

export interface WorkspaceOpportunityItem {
  id: string;
  name: string;
  business: string;
  category: string;
  place: any;
  remote?: boolean;
  platform: string;
  deliverables: string;
  budget: { min: number; max: number; currency: string };
  deadline: string;
  creators: number;
  match: number;
  cover_image_url?: string;
  image?: string;
}

export interface WorkspaceInquiryItem {
  id: string;
  business: string;
  campaign: string;
  message: string;
  budget: string;
  date: string;
  status: string;
  is_read: boolean;
  unread_count: number;
}

export interface CreatorNotificationItem {
  id: string;
  title: string;
  text: string;
  time: string;
  unread: boolean;
}

export interface CreatorProfileContextType {
  profile: CreatorProfileData;
  loading: boolean;
  error: string | null;
  website: CreatorWebsiteData | null;
  websiteLoading: boolean;
  websiteError: string | null;
  socialAccounts: SocialAccountItem[];
  socialLoading: boolean;
  socialError: string | null;
  notifications: CreatorNotificationItem[];
  notificationsLoading: boolean;
  notificationsError: string | null;
  portfolio: WorkspacePortfolioItem[];
  portfolioLoading: boolean;
  portfolioError: string | null;
  services: WorkspaceServiceItem[];
  servicesLoading: boolean;
  servicesError: string | null;
  opportunities: WorkspaceOpportunityItem[];
  opportunitiesLoading: boolean;
  opportunitiesError: string | null;
  inquiries: WorkspaceInquiryItem[];
  inquiriesLoading: boolean;
  inquiriesError: string | null;
  refreshProfile: () => Promise<void>;
  refreshWebsite: () => Promise<void>;
  refreshSocialAccounts: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  refreshPortfolio: () => Promise<void>;
  refreshServices: () => Promise<void>;
  refreshOpportunities: (params?: Record<string, string | number>) => Promise<void>;
  refreshInquiries: () => Promise<void>;
  markInquiryAsRead: (id: string) => Promise<void>;
  updateProfileState: (partial: Partial<CreatorProfileData>) => void;
}

const EMPTY_PROFILE: CreatorProfileData = {
  id: "",
  name: "",
  displayName: "",
  handle: "",
  email: "",
  photo: null,
  cover: null,
  bio: "",
  about: "",
  location: "Remote / Worldwide",
  currentLocation: "",
  remoteAvailable: true,
  travelAvailable: false,
  category: "Content Creator",
  categories: [],
  completion: 0,
  verified: false,
  currency: "INR",
  creatorType: "Content Creator",
  languageCodes: ["en"],
  timezone: "UTC",
  profileUrl: "",
  websiteUrl: "",
  websiteStatus: "draft",
  views_count: 0,
  mfa_enabled: false,
  preferences: {},
};

const CreatorProfileContext = createContext<CreatorProfileContextType | null>(null);

function formattedFallbackName(handle: string): string {
  const clean = handle.replace(/^@/, "").replace(/[._-]+/g, " ");
  return clean.replace(/\b\w/g, (char) => char.toUpperCase()) || "Creator";
}

export function CreatorProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<CreatorProfileData>(EMPTY_PROFILE);
  const [website, setWebsite] = useState<CreatorWebsiteData | null>(null);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccountItem[]>([]);
  const [notifications, setNotifications] = useState<CreatorNotificationItem[]>([]);
  const [portfolio, setPortfolio] = useState<WorkspacePortfolioItem[]>([]);
  const [services, setServices] = useState<WorkspaceServiceItem[]>([]);
  const [opportunities, setOpportunities] = useState<WorkspaceOpportunityItem[]>([]);
  const [inquiries, setInquiries] = useState<WorkspaceInquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [websiteLoading, setWebsiteLoading] = useState(true);
  const [websiteError, setWebsiteError] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState(true);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [opportunitiesLoading, setOpportunitiesLoading] = useState(true);
  const [opportunitiesError, setOpportunitiesError] = useState<string | null>(null);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);

  const fetchWebsite = useCallback(async () => {
    setWebsiteLoading(true);
    setWebsiteError(null);
    try {
      const siteData = await creatorApi.getWebsite();
      setWebsite(siteData);
      const nextStatus =
        siteData.status === "SUSPENDED"
          ? "suspended"
          : siteData.is_published && siteData.status !== "DRAFT"
            ? "published"
            : "draft";
      setProfile((prev) => ({
        ...prev,
        websiteStatus: nextStatus,
        ...(siteData.full_url ? { websiteUrl: siteData.full_url } : {}),
      }));
    } catch (err: any) {
      setWebsiteError(err?.response?.data?.detail || "Could not load website details.");
    } finally {
      setWebsiteLoading(false);
    }
  }, []);

  const fetchSocialAccounts = useCallback(async () => {
    setSocialLoading(true);
    setSocialError(null);
    try {
      const accs = await creatorApi.getSocialAccounts();
      setSocialAccounts(Array.isArray(accs) ? accs : []);
    } catch (err: any) {
      setSocialError(err?.response?.data?.detail || "Could not load social accounts.");
    } finally {
      setSocialLoading(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError(null);
    try {
      const res: any = await creatorApi.getNotifications();
      const arr = Array.isArray(res) ? res : res?.results || [];
      setNotifications(
        arr.map((n: any) => ({
          id: String(n.id),
          title: n.title || "Notification",
          text: n.message || "",
          time: n.created_at ? new Date(n.created_at).toLocaleString() : "Recent",
          unread: !n.is_read,
        })),
      );
    } catch (err: any) {
      setNotificationsError(err?.response?.data?.detail || "Could not load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    try {
      await creatorApi.markNotificationRead(id);
    } catch {
      // Optimistic state kept
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    let unreadIds: string[] = [];
    setNotifications((prev) => {
      unreadIds = prev.filter((n) => n.unread).map((n) => n.id);
      return prev.map((n) => ({ ...n, unread: false }));
    });
    if (unreadIds.length > 0) {
      await Promise.allSettled(unreadIds.map((id) => creatorApi.markNotificationRead(id)));
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await creatorApi.getProfile();
      if (data && (data.handle || data.display_name || data.id)) {
        const rawHandle = String(data.handle || "creator").replace(/^@/, "");
        const handle = `@${rawHandle}`;
        const displayName = data.display_name || formattedFallbackName(rawHandle);
        const marketplaceBase = getMarketplaceUrl();

        let location = data.location_text || "";
        if (!location && data.primary_location_details) {
          const loc = data.primary_location_details;
          location = [loc.name || loc.city, loc.country_code === "IN" ? "India" : loc.country_code]
            .filter(Boolean)
            .join(", ");
        }
        if (!location) location = "Remote / Worldwide";

        let currentLocation = "";
        if (data.current_location_details) {
          const cl = data.current_location_details;
          currentLocation = [
            cl.name || cl.city,
            cl.country_code === "IN" ? "India" : cl.country_code,
          ]
            .filter(Boolean)
            .join(", ");
        }

        let category = "Content Creator";
        let categories: string[] = [];
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          categories = data.categories.map((c: any) => c.category?.name || c.name).filter(Boolean);
          if (categories.length > 0) {
            category = categories.join(" · ");
          }
        }

        const email = data.email || authService.getEmailFromToken() || "";
        const prefs: CreatorPreferences = data.preferences || {};

        setProfile((prev) => ({
          ...prev,
          id: data.id || "",
          name: displayName,
          displayName,
          handle,
          email,
          photo: data.photo_url || null,
          cover: data.cover_url || null,
          bio: data.bio || "",
          about: data.about || "",
          location,
          currentLocation,
          remoteAvailable: data.remote_available ?? true,
          travelAvailable: data.travel_available ?? false,
          category,
          categories,
          completion:
            typeof data.completion_percentage === "number" ? data.completion_percentage : 0,
          verified: data.verification_status === "VERIFIED",
          currency: data.currency || "INR",
          creatorType: prefs.professional?.creator_type || data.creator_type || "Content Creator",
          languageCodes: Array.isArray(data.languages)
            ? data.languages.map((l: any) => l.language_code)
            : ["en"],
          timezone: prefs.regional?.timezone || data.timezone || "UTC",
          profileUrl: marketplaceBase
            ? `${marketplaceBase}/creator/${rawHandle}`
            : `/creator/${rawHandle}`,
          websiteUrl:
            prev.websiteUrl ||
            (marketplaceBase
              ? `${marketplaceBase}/site/${rawHandle.toLowerCase()}`
              : `/site/${rawHandle.toLowerCase()}`),
          views_count: typeof data.views_count === "number" ? data.views_count : 0,
          mfa_enabled: Boolean(data.mfa_enabled),
          preferences: prefs,
        }));
      }
    } catch (err: any) {
      const httpStatus = err?.response?.status;
      if (httpStatus === 401) {
        authService.clearSession();
        return;
      }
      setError(
        err?.response?.data?.detail ||
          "Could not load your creator profile. Please check your connection and retry.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPortfolio = useCallback(async () => {
    setPortfolioLoading(true);
    setPortfolioError(null);
    try {
      const data = await creatorApi.getPortfolio();
      const rawList = Array.isArray(data) ? data : data?.results || [];
      const mapped: WorkspacePortfolioItem[] = rawList.map((item: any, idx: number) => ({
        id: String(item.id),
        title: item.title || "Untitled Project",
        category: item.format_tag || item.format || "Showcase",
        brand: item.brand || item.brand_name || "Brand Partner",
        date:
          item.deliverable_date ||
          (item.created_at
            ? new Date(item.created_at).toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              })
            : "Recent"),
        image: item.image || item.media_url || "",
        mediaType: item.media_type || "REEL",
        format: item.format || item.format_tag || "Reel",
        views:
          typeof item.views === "number"
            ? item.views.toLocaleString()
            : item.views_count
              ? item.views_count.toLocaleString()
              : "0",
        order: typeof item.order === "number" ? item.order : idx,
        tags: Array.isArray(item.tags)
          ? item.tags
          : [item.format_tag || "Showcase"].filter(Boolean),
        description: item.description || "",
      }));
      setPortfolio(mapped);
    } catch (err: any) {
      setPortfolioError(err?.response?.data?.detail || "Could not load portfolio items.");
    } finally {
      setPortfolioLoading(false);
    }
  }, []);

  const fetchServices = useCallback(async () => {
    setServicesLoading(true);
    setServicesError(null);
    try {
      const data = await creatorApi.getServices();
      const rawList = Array.isArray(data) ? data : data?.results || [];
      const mapped: WorkspaceServiceItem[] = rawList.map((item: any) => {
        const priceCents = item.price_cents ?? item.starting_price_cents ?? 0;
        const currency = item.currency || "INR";
        const isContact = Boolean(item.is_contact_for_price) || priceCents === 0;
        const turnaroundDays =
          typeof item.turnaround_days === "number" && item.turnaround_days > 0
            ? item.turnaround_days
            : 7;
        return {
          id: String(item.id),
          name: item.name || "Custom Service",
          description: item.description || "Custom creator deliverable package.",
          price: isContact ? null : { amount: priceCents / 100, currency },
          isContactForPrice: isContact,
          currency,
          deliverables: item.deliverables || item.deliverables_spec || "1 deliverable",
          turnaround: `${turnaroundDays} days`,
          turnaroundDays,
          active: item.is_active ?? true,
        };
      });
      setServices(mapped);
    } catch (err: any) {
      setServicesError(err?.response?.data?.detail || "Could not load services.");
    } finally {
      setServicesLoading(false);
    }
  }, []);

  const fetchOpportunities = useCallback(async (params?: Record<string, string | number>) => {
    setOpportunitiesLoading(true);
    setOpportunitiesError(null);
    try {
      const data = await creatorApi.getOpportunities(params);
      const rawList = Array.isArray(data) ? data : data?.results || [];
      const mapped: WorkspaceOpportunityItem[] = rawList.map((item: any) => {
        const budgetNum =
          typeof item.budget === "number"
            ? item.budget
            : item.total_budget_cents
              ? item.total_budget_cents / 100
              : 500;
        const minBudget = item.budget?.min ?? budgetNum;
        const maxBudget = item.budget?.max ?? minBudget;
        const currency = item.currency || "INR";
        const locName = item.location || item.location_text || "Remote";
        const lat = typeof item.lat === "number" ? item.lat : 9.9312;
        const lng = typeof item.lng === "number" ? item.lng : 76.2673;
        const isRemote =
          !item.location_text ||
          item.location_text.toLowerCase().includes("remote") ||
          item.location_text.toLowerCase().includes("worldwide");
        return {
          id: String(item.id),
          name: item.title || item.name || "Campaign Opportunity",
          business: item.business || item.business_name || "Partner Brand",
          category: item.category || item.category_name || "General",
          place: {
            id: `loc_${item.id}`,
            name: locName,
            level: "city",
            country: "India",
            countryCode:
              locName.toLowerCase().includes("dubai") || locName.toLowerCase().includes("uae")
                ? "AE"
                : "IN",
            lat,
            lng,
          },
          remote: isRemote,
          platform: item.platform || "Instagram, YouTube",
          deliverables: item.deliverables || item.deliverables_spec || "Campaign deliverables",
          budget: { min: minBudget, max: maxBudget, currency },
          deadline: item.deadline
            ? new Date(item.deadline).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "Open",
          creators: item.creators || item.creators_needed || 1,
          match: item.match || 95,
          cover_image_url: item.cover_image_url || item.image || "",
          image: item.cover_image_url || item.image || "",
        };
      });
      setOpportunities(mapped);
    } catch (err: any) {
      setOpportunitiesError(err?.response?.data?.detail || "Could not load opportunities.");
    } finally {
      setOpportunitiesLoading(false);
    }
  }, []);

  const fetchInquiries = useCallback(async () => {
    setInquiriesLoading(true);
    setInquiriesError(null);
    try {
      const data = await creatorApi.getInquiries();
      const rawList = Array.isArray(data) ? data : data?.results || [];
      const mapped: WorkspaceInquiryItem[] = rawList.map((item: any) => {
        const budgetStr =
          typeof item.budget === "string"
            ? item.budget
            : item.budget_cents
              ? `${item.currency || "INR"} ${(item.budget_cents / 100).toLocaleString()}`
              : item.budget
                ? `${item.currency || "INR"} ${item.budget}`
                : "Contact";
        const dateStr =
          item.date ||
          (item.created_at
            ? new Date(item.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "Recent");
        const rawStatus = String(item.status || "New");
        const statusTitle = rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase();

        const isRead =
          item.is_read !== undefined
            ? Boolean(item.is_read)
            : item.unread_count !== undefined
              ? item.unread_count === 0
              : true;
        const unreadCount =
          typeof item.unread_count === "number" ? item.unread_count : isRead ? 0 : 1;

        return {
          id: String(item.id),
          business: item.business || item.business_name || "Brand Partner",
          campaign: item.campaign || item.subject || "Collaboration Proposal",
          message: item.message || "",
          budget: budgetStr,
          date: dateStr,
          status: statusTitle,
          is_read: isRead,
          unread_count: unreadCount,
        };
      });
      setInquiries(mapped);
    } catch (err: any) {
      setInquiriesError(err?.response?.data?.detail || "Could not load inquiries.");
    } finally {
      setInquiriesLoading(false);
    }
  }, []);

  const markInquiryAsRead = useCallback(async (id: string) => {
    setInquiries((prev) =>
      prev.map((inq) => (inq.id === id ? { ...inq, is_read: true, unread_count: 0 } : inq)),
    );
    try {
      await creatorApi.markInquiryRead(id);
    } catch {
      // optimistic UI update retained
    }
  }, []);

  useEffect(() => {
    if (!authService.isAuthenticated()) {
      setLoading(false);
      setWebsiteLoading(false);
      setSocialLoading(false);
      setNotificationsLoading(false);
      setPortfolioLoading(false);
      setServicesLoading(false);
      setOpportunitiesLoading(false);
      setInquiriesLoading(false);
      return;
    }
    void fetchProfile();
    void fetchWebsite();
    void fetchSocialAccounts();
    void fetchNotifications();
    void fetchPortfolio();
    void fetchServices();
    void fetchOpportunities();
    void fetchInquiries();
  }, [
    fetchProfile,
    fetchWebsite,
    fetchSocialAccounts,
    fetchNotifications,
    fetchPortfolio,
    fetchServices,
    fetchOpportunities,
    fetchInquiries,
  ]);

  const updateProfileState = useCallback((partial: Partial<CreatorProfileData>) => {
    setProfile((prev) => ({ ...prev, ...partial }));
  }, []);

  return (
    <CreatorProfileContext.Provider
      value={{
        profile,
        loading,
        error,
        website,
        websiteLoading,
        websiteError,
        socialAccounts,
        socialLoading,
        socialError,
        notifications,
        notificationsLoading,
        notificationsError,
        portfolio,
        portfolioLoading,
        portfolioError,
        services,
        servicesLoading,
        servicesError,
        opportunities,
        opportunitiesLoading,
        opportunitiesError,
        inquiries,
        inquiriesLoading,
        inquiriesError,
        refreshProfile: fetchProfile,
        refreshWebsite: fetchWebsite,
        refreshSocialAccounts: fetchSocialAccounts,
        refreshNotifications: fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        refreshPortfolio: fetchPortfolio,
        refreshServices: fetchServices,
        refreshOpportunities: fetchOpportunities,
        refreshInquiries: fetchInquiries,
        markInquiryAsRead,
        updateProfileState,
      }}
    >
      {children}
    </CreatorProfileContext.Provider>
  );
}

export function useCurrentCreator(): CreatorProfileContextType {
  const ctx = useContext(CreatorProfileContext);
  if (!ctx) {
    return {
      profile: EMPTY_PROFILE,
      loading: false,
      error: null,
      website: null,
      websiteLoading: false,
      websiteError: null,
      socialAccounts: [],
      socialLoading: false,
      socialError: null,
      notifications: [],
      notificationsLoading: false,
      notificationsError: null,
      portfolio: [],
      portfolioLoading: false,
      portfolioError: null,
      services: [],
      servicesLoading: false,
      servicesError: null,
      opportunities: [],
      opportunitiesLoading: false,
      opportunitiesError: null,
      inquiries: [],
      inquiriesLoading: false,
      inquiriesError: null,
      refreshProfile: async () => {},
      refreshWebsite: async () => {},
      refreshSocialAccounts: async () => {},
      refreshNotifications: async () => {},
      markNotificationRead: async () => {},
      markAllNotificationsRead: async () => {},
      refreshPortfolio: async () => {},
      refreshServices: async () => {},
      refreshOpportunities: async () => {},
      refreshInquiries: async () => {},
      markInquiryAsRead: async () => {},
      updateProfileState: () => {},
    };
  }
  return ctx;
}

/**
 * Resolves media URLs: converts relative paths (e.g. /media/...) to full backend URLs
 * so images are loaded from the Django API server rather than the frontend dev server.
 */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  const backendOrigin = getBackendOrigin();
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return backendOrigin ? `${backendOrigin}${normalizedPath}` : normalizedPath;
}

/**
 * Renders the creator's avatar image, or a polished initials placeholder if no photo is uploaded.
 */
export function CreatorAvatar({
  src,
  name,
  className = "size-8 rounded-md object-cover",
  fallbackClassName = "text-xs font-black",
}: {
  src?: string | null | undefined;
  name?: string | undefined;
  className?: string | undefined;
  fallbackClassName?: string | undefined;
}) {
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
  }, [src]);

  const initials =
    (name || "Creator")
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "CR";

  const resolvedSrc = resolveMediaUrl(src);

  if (resolvedSrc && !error) {
    return (
      <img
        src={resolvedSrc}
        alt={name || "Creator avatar"}
        loading="lazy"
        decoding="async"
        onError={() => setError(true)}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <div
      className={cn(
        "grid place-items-center rounded-md bg-gradient-to-br from-coral to-coral-soft text-primary-foreground select-none shrink-0 border border-coral/30 shadow-sm",
        className,
      )}
      aria-label={name || "Creator avatar"}
    >
      <span className={fallbackClassName}>{initials}</span>
    </div>
  );
}

/**
 * Renders the creator's cover image or an elegant gradient banner if no cover is uploaded.
 */
export function CreatorCover({
  src,
  alt = "Creator cover photo",
  className = "h-full w-full object-cover",
}: {
  src?: string | null | undefined;
  alt?: string | undefined;
  className?: string | undefined;
}) {
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
  }, [src]);

  const resolvedSrc = resolveMediaUrl(src);

  if (resolvedSrc && !error) {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setError(true)}
        className={className}
      />
    );
  }
  return (
    <div
      className={cn(
        "h-full w-full bg-gradient-to-br from-primary/10 via-coral/15 to-teal/10 flex items-center justify-center text-muted-foreground/50",
        className,
      )}
    >
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-muted-foreground/60">
        Creator Showcase
      </span>
    </div>
  );
}
