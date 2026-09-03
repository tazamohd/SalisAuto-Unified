/**
 * API client.
 *
 * Wraps fetch with the JWT, a single-flight refresh, and the error envelope the
 * API returns (`{ error: { code, message, field? } }`, per handoff/API_ENDPOINTS.md).
 */
import { useSession } from "./session";

const BASE = import.meta.env.VITE_API_URL ?? "/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;

  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export interface ListParams {
  page?: number;
  pageSize?: number;
  /** `field:desc` */
  sort?: string;
  q?: string;
  filter?: Record<string, string | number | boolean | undefined>;
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export function listQuery(params: ListParams = {}): string {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));
  if (params.sort) sp.set("sort", params.sort);
  if (params.q) sp.set("q", params.q);
  for (const [k, v] of Object.entries(params.filter ?? {})) {
    if (v !== undefined && v !== "") sp.set(`filter[${k}]`, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** In-flight refresh, so a burst of 401s triggers exactly one token exchange. */
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const { refreshToken, setTokens, signOut } = useSession.getState();
    if (!refreshToken) {
      signOut();
      return false;
    }
    try {
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        signOut();
        return false;
      }
      const body = (await res.json()) as { accessToken: string; refreshToken: string };
      setTokens(body.accessToken, body.refreshToken);
      return true;
    } catch {
      signOut();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Set false for the auth endpoints themselves. */
  auth?: boolean;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, auth = true, headers, ...rest } = opts;

  const send = async (): Promise<Response> => {
    const h = new Headers(headers);
    if (body !== undefined && !(body instanceof FormData)) {
      h.set("content-type", "application/json");
    }
    if (auth) {
      const token = useSession.getState().accessToken;
      if (token) h.set("authorization", `Bearer ${token}`);
    }
    return fetch(`${BASE}${path}`, {
      ...rest,
      headers: h,
      body:
        body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  };

  let res = await send();

  if (res.status === 401 && auth) {
    const ok = await refreshTokens();
    if (ok) res = await send();
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const payload = text ? safeJson(text) : null;

  if (!res.ok) {
    const err = (payload as { error?: { code?: string; message?: string; field?: string } })?.error;
    throw new ApiError(
      res.status,
      err?.code ?? String(res.status),
      err?.message ?? res.statusText ?? "Request failed",
      err?.field
    );
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: "PUT", body }),
  del: <T>(path: string, opts?: RequestOptions) => request<T>(path, { ...opts, method: "DELETE" }),
};
