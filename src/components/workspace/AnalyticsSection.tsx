import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge, PageTop, SectionHead } from "@/components/workspace-shared";
import { creatorApi } from "@/lib/creator-api";
import { useCurrentCreator } from "@/lib/creator-profile-context";

function Ranking({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <div className="creator-card creator-card-hover p-5">
      <h3 className="font-display text-xl">{title}</h3>
      <div className="mt-5 space-y-4">
        {rows.map((r, i) => (
          <div
            key={`${r[0]}-${i}`}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
          >
            <span className="grid size-7 place-items-center rounded-md bg-muted text-xs font-black">
              {i + 1}
            </span>
            <span className="truncate text-xs font-bold">{r[0]}</span>
            <strong className="text-xs text-teal">{r[1]}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsSection() {
  const { profile, portfolio, services, website } = useCurrentCreator();
  const [liveAnalytics, setLiveAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    setLoadError(null);
    try {
      const data = await creatorApi.getAnalytics();
      if (data) {
        setLiveAnalytics(data);
      }
    } catch (err: any) {
      setLoadError(err?.response?.data?.detail || "Could not load live analytics from the server.");
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const emptyChart = useMemo(
    () => [
      { day: "Mon", views: 0, visitors: 0 },
      { day: "Tue", views: 0, visitors: 0 },
      { day: "Wed", views: 0, visitors: 0 },
      { day: "Thu", views: 0, visitors: 0 },
      { day: "Fri", views: 0, visitors: 0 },
      { day: "Sat", views: 0, visitors: 0 },
      { day: "Sun", views: 0, visitors: 0 },
    ],
    [],
  );

  const chartData = liveAnalytics?.chart_data?.length ? liveAnalytics.chart_data : emptyChart;

  const websiteVisitorsCount = liveAnalytics?.website_visitors ?? website?.visitors_count ?? 0;
  const profileViewsCount = liveAnalytics?.profile_views ?? profile.views_count ?? 0;
  const portfolioViewsCount = liveAnalytics?.portfolio_views ?? 0;
  const totalInquiries = liveAnalytics?.total_inquiries ?? 0;
  const newInquiries = liveAnalytics?.new_inquiries ?? 0;
  const negotiatingInquiries = liveAnalytics?.negotiating_inquiries ?? 0;
  const acceptedInquiries = liveAnalytics?.accepted_inquiries ?? 0;
  const activeCollabs = liveAnalytics?.active_collabs ?? 0;

  const statMetrics = [
    { label: "Profile views", value: profileViewsCount.toLocaleString(), badge: "Live total", positive: profileViewsCount > 0 },
    {
      label: "Website visitors",
      value: websiteVisitorsCount.toLocaleString(),
      badge: website?.is_published ? "Published" : "Draft",
      positive: Boolean(website?.is_published),
    },
    { label: "Portfolio views", value: portfolioViewsCount.toLocaleString(), badge: `${portfolio.length} items`, positive: portfolioViewsCount > 0 },
    { label: "Active Inquiries", value: totalInquiries.toLocaleString(), badge: `${newInquiries} new`, positive: newInquiries > 0 },
    { label: "In Negotiation", value: negotiatingInquiries.toLocaleString(), badge: "In discussion", positive: negotiatingInquiries > 0 },
    { label: "Accepted Deals", value: acceptedInquiries.toLocaleString(), badge: `${activeCollabs} active`, positive: activeCollabs > 0 },
  ];

  const hasChartActivity = chartData.some(
    (point: { views?: number; visitors?: number }) =>
      (point.views ?? 0) > 0 || (point.visitors ?? 0) > 0,
  );

  const topPortfolioRows: string[][] =
    liveAnalytics?.top_portfolio && liveAnalytics.top_portfolio.length > 0
      ? liveAnalytics.top_portfolio.map((p: any) => [
          p.title,
          p.views || `${(p.views_count ?? 0).toLocaleString()} views`,
        ])
      : portfolio.length > 0
        ? portfolio.slice(0, 3).map((p) => [p.title, `${p.views || "0"} views`])
        : [["No portfolio items yet", "0 views"]];

  const topTrafficRows: string[][] =
    liveAnalytics?.traffic_sources && liveAnalytics.traffic_sources.length > 0
      ? liveAnalytics.traffic_sources.map((t: any) => [t.source, t.percentage])
      : [["No referral data recorded yet", "—"]];

  const topServicesRows: string[][] =
    liveAnalytics?.top_services && liveAnalytics.top_services.length > 0
      ? liveAnalytics.top_services.map((s: any) => [
          s.name,
          `${(s.views_count ?? s.bookings_count ?? 0).toLocaleString()} views`,
        ])
      : services.length > 0
        ? services
            .slice(0, 3)
            .map((s) => [s.name, s.active ? "Active · 0 tracked views" : "Hidden"])
        : [["No services packaged", "0 views"]];

  return (
    <div>
      <PageTop label="YOUR GROWTH, MADE CLEAR">
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground">
          <span>Last 7 days · Live workspace summary</span>
        </div>
      </PageTop>

      {loadError && (
        <div className="mb-4 creator-card border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAnalytics()}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {loadingAnalytics
          ? Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-24 rounded-xl" />
            ))
          : statMetrics.map((x) => (
              <div key={x.label} className="creator-card creator-card-hover p-4">
                <p className="text-xs font-bold text-muted-foreground">{x.label}</p>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <strong className="text-2xl">{x.value}</strong>
                  <Badge tone={x.positive ? "teal" : "neutral"}>
                    {x.positive && <TrendingUp className="size-3" />}
                    {x.badge}
                  </Badge>
                </div>
              </div>
            ))}
      </div>
      <div className="creator-card mt-6 p-5 sm:p-6">
        <SectionHead eyebrow="LAST 7 DAYS" title="Attention over time" />
        {loadingAnalytics && !liveAnalytics ? (
          <Skeleton className="h-[240px] w-full rounded-xl sm:h-[320px]" />
        ) : (
          <div
            className="relative h-[240px] sm:h-[320px]"
            role="img"
            aria-label="Attention over time area chart showing portfolio views and inquiries for the last 7 days"
          >
            {!hasChartActivity && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <span className="mx-4 rounded-xl border bg-card/95 px-4 py-1.5 text-center text-xs font-semibold text-muted-foreground shadow-xs sm:rounded-full">
                  No view or inquiry activity recorded in the last 7 days
                </span>
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--coral)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--coral)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis width={34} tickLine={false} axisLine={false} fontSize={10} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    borderColor: "var(--border)",
                    backgroundColor: "var(--card)",
                    color: "var(--foreground)",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Portfolio Views"
                  stroke="var(--coral)"
                  strokeWidth={3}
                  fill="url(#areaFill)"
                />
                <Area
                  type="monotone"
                  dataKey="visitors"
                  name="Inquiries"
                  stroke="var(--teal)"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {loadingAnalytics && !liveAnalytics ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-52 rounded-2xl" />
          ))
        ) : (
          <>
            <Ranking title="Top Portfolio Content" rows={topPortfolioRows} />
            <Ranking title="Top Traffic Sources" rows={topTrafficRows} />
            <Ranking title="Most Viewed Services" rows={topServicesRows} />
          </>
        )}
      </div>
    </div>
  );
}
