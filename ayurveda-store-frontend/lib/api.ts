/**
 * API client.
 *
 * One place that knows how to talk to the backend, so no component builds a
 * URL or unwraps an envelope by hand.
 *
 * Two things it handles that a bare `fetch` would not:
 *
 *  1. **Envelope unwrapping.** Every backend response is
 *     `{ success, data, meta }`. Callers want `data`, so `apiFetch` returns it
 *     directly and throws `ApiRequestError` on `success: false` — which means
 *     a failed request surfaces as an exception a React error boundary or a
 *     try/catch can handle, not as a silently-undefined value.
 *
 *  2. **Credentials.** The cart and refresh token live in httpOnly cookies, so
 *     every browser request must send `credentials: 'include'`. Forgetting it
 *     on one call would silently create a second, empty cart.
 */
import type { ApiEnvelope, ApiError, ApiMeta } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
export const API_BASE = `${API_URL}/api/v1`;

/** Thrown for any non-2xx response or `success: false` body. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiError['details'];

  constructor(status: number, error: ApiError) {
    super(error.message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = error.code;
    this.details = error.details;
  }

  /** Field errors as `{ fieldName: message }`, for rendering under inputs. */
  get fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const detail of this.details ?? []) {
      if (!map[detail.field]) map[detail.field] = detail.message;
    }
    return map;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

/** Build a query string, dropping empty values so URLs stay clean. */
export function buildQuery(params: Query = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export interface FetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Query;
  /**
   * Next.js caching. Server components pass `{ revalidate: n }` to cache
   * content for n seconds; anything user-specific passes `cache: 'no-store'`.
   */
  next?: { revalidate?: number; tags?: string[] };
}

/**
 * Perform a request and return the unwrapped `data` payload.
 *
 * @throws {ApiRequestError} on a failed response.
 */
export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { body, query, headers, ...rest } = options;

  const response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
    ...rest,
    // Cookies carry the guest cart token and the refresh token.
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // 204 No Content has no body to parse.
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiRequestError(response.status, {
      code: 'INVALID_RESPONSE',
      message: `The server returned an unreadable response (${response.status}).`,
    });
  }

  if (!response.ok || !payload.success) {
    const error = 'error' in payload
      ? payload.error
      : { code: 'UNKNOWN', message: `Request failed with status ${response.status}.` };
    throw new ApiRequestError(response.status, error);
  }

  return payload.data;
}

/** Variant that also returns `meta`, for paginated list endpoints. */
export async function apiFetchWithMeta<T>(
  path: string,
  options: FetchOptions = {},
): Promise<{ data: T; meta: ApiMeta }> {
  const { body, query, headers, ...rest } = options;

  const response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
    ...rest,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = (await response.json()) as ApiEnvelope<T>;

  if (!response.ok || !payload.success) {
    const error = 'error' in payload
      ? payload.error
      : { code: 'UNKNOWN', message: `Request failed with status ${response.status}.` };
    throw new ApiRequestError(response.status, error);
  }

  return { data: payload.data, meta: payload.meta ?? {} };
}

/**
 * Server-component fetch that degrades instead of crashing the page.
 *
 * Content and catalogue reads are not worth a 500 if the API blips — a
 * homepage with fallback copy beats an error screen. Anything where a wrong
 * answer matters (cart, checkout, orders) deliberately does **not** use this.
 */
export async function apiFetchSafe<T>(path: string, options: FetchOptions, fallback: T): Promise<T> {
  try {
    return await apiFetch<T>(path, options);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[api] GET ${path} failed, using fallback — ${message}`);
    }
    return fallback;
  }
}

/**
 * Resolve an image path from the API to something `next/image` can load.
 *
 * Uploaded images come back as root-relative (`/uploads/products/x.jpg`) and
 * are served by the API, not the Next server, so they need the API origin
 * prefixed. Absolute URLs (Unsplash, a CDN) pass through untouched.
 */
export function resolveImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/uploads/')) return `${API_URL}${url}`;
  return url;
}
