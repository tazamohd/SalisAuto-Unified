# Client Examples

| | |
|---|---|
| **Audience** | Engineers and integration partners writing their first calls |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_openapi_conventions_and_authentication.md`, `03_errors_pagination_and_versioning.md` |

## Summary

Worked examples in curl and TypeScript. Every host is a placeholder and every credential is referenced by environment variable name. Nothing in this document is a real endpoint address or a real secret.

## Placeholders used

| Placeholder | Meaning |
|---|---|
| `$SALISAUTO_BASE_URL` | The deployment's base URL, for example a tenant's own domain |
| `$SALISAUTO_USERNAME` | The integration account's user name |
| `$SALISAUTO_PASSWORD` | The integration account's password |
| `$COOKIE_JAR` | A local file path where curl stores the session cookie |

Set these in your own environment. Never commit them, never paste them into a document, and never log them.

## Sign in and hold the session

Authentication is session-based, so a non-browser client must persist the cookie and resend it.

```bash
curl -s -c "$COOKIE_JAR" \
  -X POST "$SALISAUTO_BASE_URL/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$SALISAUTO_USERNAME\",\"password\":\"$SALISAUTO_PASSWORD\"}"
```

Subsequent calls send the jar back:

```bash
curl -s -b "$COOKIE_JAR" "$SALISAUTO_BASE_URL/api/auth/me"
```

## Read a paginated collection

```bash
curl -s -b "$COOKIE_JAR" \
  "$SALISAUTO_BASE_URL/api/customers?page=1&limit=50"
```

The response envelope carries `success`, `data`, `error`, and a `meta` object with `total`, `page`, and `limit`. Loop on `page` until the accumulated count reaches `total`; do not guess the number of pages.

## Filter with a date range

Always bound a query over historical data.

```bash
curl -s -b "$COOKIE_JAR" \
  "$SALISAUTO_BASE_URL/api/job-cards?status=completed&from=2026-08-01&to=2026-08-31&page=1&limit=100"
```

## Create a record

```bash
curl -s -b "$COOKIE_JAR" \
  -X POST "$SALISAUTO_BASE_URL/api/customers" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Example Customer",
    "phone": "+9665XXXXXXXX",
    "preferredLanguage": "ar"
  }'
```

A 400 response carries a field-level list. Surface those fields to the user rather than a generic failure.

## Partial update

```bash
curl -s -b "$COOKIE_JAR" \
  -X PATCH "$SALISAUTO_BASE_URL/api/customers/{id}" \
  -H 'Content-Type: application/json' \
  -d '{"preferredLanguage": "en"}'
```

## TypeScript client

A minimal wrapper that handles the envelope, re-authentication, and backoff.

```ts
type Envelope<T> = {
  success: boolean;
  data: T | null;
  error: string | null;
  meta?: { total: number; page: number; limit: number };
};

const BASE = process.env.SALISAUTO_BASE_URL!;

async function request<T>(
  path: string,
  init: RequestInit = {},
  attempt = 0,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });

  if (res.status === 401 && attempt === 0) {
    await login();
    return request<T>(path, init, attempt + 1);
  }

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    const waitMs = 2 ** attempt * 500 + Math.random() * 250;
    await new Promise((r) => setTimeout(r, waitMs));
    return request<T>(path, init, attempt + 1);
  }

  const body = (await res.json()) as Envelope<T>;
  if (!res.ok || !body.success || body.data === null) {
    throw new Error(body.error ?? `Request failed with status ${res.status}`);
  }
  return body.data;
}

async function login(): Promise<void> {
  await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: process.env.SALISAUTO_USERNAME,
      password: process.env.SALISAUTO_PASSWORD,
    }),
  });
}
```

Paging with the same wrapper:

```ts
async function fetchAll<T>(path: string, limit = 100): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const batch = await request<T[]>(`${path}${sep}page=${page}&limit=${limit}`);
    out.push(...batch);
    if (batch.length < limit) return out;
  }
}
```

## Health check

Health endpoints are unauthenticated so monitoring can reach them.

```bash
curl -s "$SALISAUTO_BASE_URL/api/health"
```

## Practices that keep an integration healthy

- Bound every historical query with a date range.
- Handle 401 by re-authenticating once, not by retrying in a loop.
- Back off with jitter on 429 and 5xx.
- Re-read before retrying a create that timed out, so you do not duplicate.
- Tolerate unknown fields in responses; additive changes are not breaking.
- Keep credentials in environment variables, per environment, never in code or documents.

## Open items

- Exact authentication path and health path should be confirmed against the running build before hard-coding. `[to confirm]`
- Confirm whether a server-to-server token flow exists as an alternative to session cookies. `[to confirm]`
