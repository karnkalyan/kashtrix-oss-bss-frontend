// lib/api.ts
import toast from "react-hot-toast";

type ApiRequestInit = RequestInit & {
  suppressToast?: boolean;
  timeoutMs?: number;
};

/**
 * Dynamically resolves the API base URL based on the current browser domain.
 * This allows one build to work on multiple domains.
 */
export function getDynamicBaseUrl(): string {
  if (typeof window === "undefined") {
    // Server-side (Middleware/SSR) fallback
    return process.env.INTERNAL_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3200";
  }

  const hostname = window.location.hostname;

  const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (configuredBase) return configuredBase;

  // Same-origin production path: https://frontend-domain/api
  if (hostname !== "localhost" && hostname !== "127.0.0.1" && !hostname.startsWith("192.168.")) {
    return "/api";
  }

  // Local development fallback: use the exact same hostname the user is visiting
  return `http://${hostname}:3200`;
}

export const getApiUrl = getDynamicBaseUrl;

/**
 * Get WebSocket URL based on current domain
 */
export function getWebSocketUrl(): string {
  if (typeof window === "undefined") {
    return "";
  }

  const baseUrl = getDynamicBaseUrl();
  if (baseUrl.startsWith("/")) {
    return `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;
  }
  try {
    const url = new URL(baseUrl);
    // Change the protocol to ws or wss
    url.protocol = url.protocol.replace("http", "ws");
    // Change the path to /ws
    url.pathname = "/ws";
    return url.toString();
  } catch {
    const hostname = window.location.hostname;
    return `ws://${hostname}:3200/ws`;
  }
}

export function buildApiAssetUrl(assetPath?: string | null): string {
  if (!assetPath) return "";
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith("data:") || assetPath.startsWith("blob:")) {
    return assetPath;
  }

  let cleanPath = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  if (cleanPath.startsWith("/uploads/")) {
    cleanPath = `/api${cleanPath}`;
  }

  const baseUrl = getDynamicBaseUrl().replace(/\/+$/, "");
  if (baseUrl && !baseUrl.startsWith("/")) {
    return `${baseUrl}${cleanPath}`;
  }

  return cleanPath;
}

function isClient() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function isPublicAuthPage() {
  if (!isClient()) return false;
  return ["/login", "/forgot-password", "/reset-password"].some(
    path => window.location.pathname === path || window.location.pathname.startsWith(`${path}/`)
  );
}

function notifyLicenseExpired(payload: any, fallbackMessage: string) {
  if (!isClient()) return;
  window.dispatchEvent(new CustomEvent("license-expired", {
    detail: {
      message: payload?.message || payload?.error || fallbackMessage,
      hwid: payload?.hwid || null,
    },
  }));
}

async function parseResponsePayload(res: Response) {
  try {
    return await res.clone().json();
  } catch {
    try {
      return await res.clone().text();
    } catch {
      return null;
    }
  }
}

// Global state for token refresh mutex
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;
const lastGetRequestAt = new Map<string, number>();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiRequest<T = any>(
  endpoint: string,
  options: ApiRequestInit = {}
): Promise<T> {
  const suppressToast = options.suppressToast === true;
  const timeoutMs = options.timeoutMs;
  delete options.suppressToast;
  delete options.timeoutMs;
  if (timeoutMs && !options.signal && typeof AbortSignal !== "undefined" && "timeout" in AbortSignal) {
    options.signal = AbortSignal.timeout(timeoutMs);
  }
  // Get the URL dynamically for every request
  const BASE_URL = getDynamicBaseUrl().replace(/\/+$/, "");
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${BASE_URL}${cleanEndpoint}`;
  const method = (options.method || "GET").toUpperCase();
  const canCoalesce = method === "GET" && !options.body;

  options.credentials = "include";

  const selectedBranchId = isClient() ? localStorage.getItem("selected-branch-id") : null;
  const throttleKey = canCoalesce ? `${url}:${selectedBranchId || ""}` : "";

  if (!(options.body instanceof FormData)) {
    options.headers = {
      "Content-Type": "application/json",
      ...(selectedBranchId ? { "x-selected-branch-id": selectedBranchId } : {}),
      ...(options.headers || {}),
    };
  } else {
    const newHeaders = { 
      ...(selectedBranchId ? { "x-selected-branch-id": selectedBranchId } : {}),
      ...(options.headers || {}) 
    } as Record<string, any>;
    delete newHeaders["Content-Type"];
    options.headers = newHeaders;
  }

  if (throttleKey) {
    const previous = lastGetRequestAt.get(throttleKey) || 0;
    const elapsed = Date.now() - previous;
    if (elapsed < 120) {
      await sleep(120 - elapsed);
    }
    lastGetRequestAt.set(throttleKey, Date.now());
  }

  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (err: any) {
    const msg = err?.name === "TimeoutError"
      ? "The server took too long to respond. Please try again."
      : "Server error. Please check your connection and try again.";
    if (isClient() && !suppressToast) toast.error(msg);
    throw new Error(msg);
  }

  // 401/403 auth refresh flow
  const isPublicAuthRequest = ["/auth/login", "/auth/forgot-password", "/auth/reset-password"].some(path => endpoint.includes(path));
  if ((response.status === 401 || (response.status === 403 && !endpoint.includes("/auth/"))) && !endpoint.includes("/auth/refresh") && !isPublicAuthRequest) {
    if (!isRefreshing) {
      isRefreshing = true;
      refreshPromise = fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      }).then(async (refreshRes) => {
        if (!refreshRes.ok) {
           if (isClient() && !isPublicAuthPage()) {
              toast.error("Session expired. Please login again.");
              window.location.href = "/login";
           }
           return false;
        }
        try {
          // Simply succeed, cookies are updated automatically by backend response
          await refreshRes.json();
        } catch (e) {
          console.error("Failed to parse refresh token response:", e);
        }
        return true;
      }).catch(() => false)
        .finally(() => {
          isRefreshing = false;
        });
    }

    const refreshSuccess = await refreshPromise;
    
    if (refreshSuccess) {
      // Retry the original request
      response = await fetch(url, options);
    } else {
      throw new Error("Session expired");
    }
  }

  // Handle errors
  if (!response.ok) {
    const payload = await parseResponsePayload(response);
    let payloadStr: string;

    if (payload && typeof payload === "object" && ("error" in payload || "message" in payload)) {
      payloadStr = String((payload as any).error || (payload as any).message);
    } else if (typeof payload === "string") {
      const trimmed = payload.trim();
      if (trimmed.startsWith("<!DOCTYPE") || trimmed.startsWith("<html")) {
        payloadStr = response.status === 404
          ? "Requested service endpoint was not found. Please ensure the backend service is updated and running."
          : `Unexpected server response (${response.status}). Please try again.`;
      } else {
        payloadStr = trimmed || `${response.status} ${response.statusText}`;
      }
    } else {
      payloadStr = `${response.status} ${response.statusText}`;
    }

    // If licenseExpired or 402 is returned, FIRST attempt session refresh in case it was triggered by missing/expired tenant auth
    if (response.status === 402 || (payload && typeof payload === "object" && (payload as any).licenseExpired)) {
      if (!endpoint.includes("/auth/") && !isPublicAuthRequest) {
        try {
          const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
          });
          if (refreshRes.ok) {
            // Retrying original request with refreshed session!
            const retryRes = await fetch(url, options);
            if (retryRes.ok) {
              const retryContentType = retryRes.headers.get("content-type") || "";
              if (retryContentType.includes("application/json")) {
                return (await retryRes.json()) as T;
              }
              return null as unknown as T;
            }
          }
        } catch (e) {
          // ignore error and proceed to notify license expired
        }
      }

      notifyLicenseExpired(payload, payloadStr);
      throw new Error(payloadStr);
    }

    if (response.status >= 500 && (!payloadStr || payloadStr === "Internal Server Error")) {
      payloadStr = "Internal server error. Please try again.";
    }

    if (isClient() && !suppressToast) toast.error(payloadStr);
    throw new Error(payloadStr);
  }

  // Notify navbar wallet badge immediately whenever a recharge, payment, or wallet transfer succeeds
  if (
    isClient() &&
    method !== "GET" &&
    (cleanEndpoint.startsWith("/billing/renew") ||
      cleanEndpoint.startsWith("/billing/pay") ||
      cleanEndpoint.startsWith("/billing/create-custom-invoice") ||
      cleanEndpoint.startsWith("/wallet/"))
  ) {
    window.dispatchEvent(new CustomEvent("wallet-balance-updated"));
  }

  // Success parsing
  if (response.status === 204 || response.status === 205)
    return null as unknown as T;

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}
