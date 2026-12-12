const env = import.meta.env as Record<string, string | undefined>;

function stripTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export function getApiBaseUrl(): string {
  const configured = env["VITE_API_URL"] || env["VITE_API_BASE_URL"];
  if (configured && configured.trim()) {
    const clean = stripTrailingSlashes(configured);
    return clean.endsWith("/api/v1") ? clean : `${clean}/api/v1`;
  }
  if (typeof window !== "undefined") {
    const { protocol, hostname, origin } = window.location;
    if (isLocalHostname(hostname)) {
      return `${protocol}//${hostname}:8000/api/v1`;
    }
    return `${stripTrailingSlashes(origin)}/api/v1`;
  }
  return "/api/v1";
}

export function getBackendOrigin(): string {
  const apiBase = getApiBaseUrl();
  if (apiBase.startsWith("http://") || apiBase.startsWith("https://")) {
    return stripTrailingSlashes(apiBase.replace(/\/api\/v1\/?$/, ""));
  }
  if (typeof window !== "undefined") {
    return stripTrailingSlashes(window.location.origin);
  }
  return "";
}

export function getWsBaseUrl(): string {
  const configured = env["VITE_WS_URL"];
  if (configured && configured.trim()) {
    return stripTrailingSlashes(configured);
  }
  const backendOrigin = getBackendOrigin();
  if (backendOrigin.startsWith("https://")) {
    return backendOrigin.replace(/^https:\/\//, "wss://");
  }
  if (backendOrigin.startsWith("http://")) {
    return backendOrigin.replace(/^http:\/\//, "ws://");
  }
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = isLocalHostname(window.location.hostname)
      ? `${window.location.hostname}:8000`
      : window.location.host;
    return `${protocol}//${host}`;
  }
  return "";
}

export function getMarketplaceUrl(): string {
  const configured = env["VITE_MARKETPLACE_URL"] || env["VITE_SITE_URL"];
  if (configured && configured.trim()) {
    return stripTrailingSlashes(configured);
  }
  if (typeof window !== "undefined") {
    const { protocol, hostname, port, origin } = window.location;
    if (isLocalHostname(hostname) && port === "8080") {
      return `${protocol}//${hostname}:8082`;
    }
    return stripTrailingSlashes(origin);
  }
  return "";
}

export function getBusinessUrl(): string {
  const configured = env["VITE_BUSINESS_URL"] || env["VITE_BUSINESS_HUB_URL"];
  if (configured && configured.trim()) {
    return stripTrailingSlashes(configured);
  }
  if (typeof window !== "undefined") {
    const { protocol, hostname, port, origin } = window.location;
    if (isLocalHostname(hostname) && port === "8080") {
      return `${protocol}//${hostname}:8083`;
    }
    return stripTrailingSlashes(origin);
  }
  return "";
}

export function getPublicDomain(): string {
  const configured = env["VITE_PUBLIC_DOMAIN"];
  return configured && configured.trim() ? configured.trim() : "influencers.com";
}
