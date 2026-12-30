/** Structured JSON logs with PII redaction.
 *
 *  A log line is a place personal data leaks to, and it leaks there with a long
 *  retention period and a wide audience. Authorization headers, tokens, phone
 *  numbers, national ids and payment references are redacted at the serialiser,
 *  not by remembering not to log them.
 */
import type { FastifyServerOptions } from 'fastify'

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["idempotency-key"]',
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.newPassword',
  'req.body.otp',
  'req.body.token',
  'req.body.accessToken',
  'req.body.refreshToken',
  'req.body.phone',
  'req.body.email',
  'req.body.buyerVatNumber',
  'req.body.buyerAddress',
  'req.query.token',
  'req.params.token',
  '*.password',
  '*.passwordHash',
  '*.refreshToken',
  '*.accessToken',
  '*.codeHash',
  /* N-04. The `req` serialiser below already drops the query string from the
   * request line, but it is the only thing that did, and it governs exactly one
   * key. Two gaps were left:
   *
   *  - `req.url` itself was unredacted, so the serialiser was load-bearing: a
   *    future edit to it — or any log line that binds a raw request object
   *    under `req` without going through it — reinstated the leak silently.
   *  - `path`, which is the binding roughly a dozen route error helpers use
   *    (`request.log.warn({ path: request.url }, …)` in `auth/routes.ts`,
   *    `routes/payments.ts`, `routes/messaging.ts`, `routes/crm.ts` and the
   *    rest). Those lines carried the *whole* URL, query string included, at
   *    `warn` — which is to say the refusals and the rejected webhook
   *    signatures, the lines most likely to be read, kept and forwarded.
   *
   * A recovery token travels as `?token=<id>.<code>` and an invite link as a
   * path segment, so this is a credential in a log line, not a hypothetical. */
  'req.url',
  'path',
]

/** Keys whose value is a URL or a URL path.
 *
 *  Blanket-redacting these would cost more than it buys: "a caller was refused
 *  on [redacted]" is not a log line anyone can act on, and the route is the
 *  whole reason those lines exist. The secrets are in the query string and in
 *  a handful of token path segments, so those are the parts that go and the
 *  rest of the route stays. */
const URL_KEYS: ReadonlySet<string> = new Set(['url', 'path'])

/** Paths whose next segment is a bearer credential.
 *
 *  Query-string redaction is not enough on its own. Customer approval links
 *  (`/public/estimates/<token>`), invite links (`/auth/invite/<token>`),
 *  waiting-room boards and vehicle-history shares carry their token as a path
 *  segment. Fastify's automatic request log and every `{ path: request.url }`
 *  refusal line would otherwise keep that segment whole. Each pattern rewrites
 *  only the credential segment, leaving the route legible. */
const TOKEN_PATH_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(\/auth\/invite\/)[^/]+/g, '$1[redacted]'],
  [/(\/public\/estimates\/)[^/]+/g, '$1[redacted]'],
  [/(\/public\/waiting-room\/)[^/]+/g, '$1[redacted]'],
  [/(\/public\/vehicle-history\/)[^/]+/g, '$1[redacted]'],
]

/** Drops the query string and redacts bearer-token path segments from a URL
 *  or path, leaving the route readable for operators.
 *
 *  Exported because the logger is not the only place a request URL can end up
 *  in an error message (`http/context.ts` names the route in its wiring
 *  error, and that error can be logged at 500 with its message). */
export function redactUrl(value: string): string {
  const mark = value.indexOf('?')
  let out = mark < 0 ? value : value.slice(0, mark)
  for (const [pattern, replacement] of TOKEN_PATH_PATTERNS) {
    out = out.replace(pattern, replacement)
  }
  return out
}

/** Replaces a redacted value.
 *
 *  Exported for `logger-redaction.test.ts`, which exercises it directly as well
 *  as through a real pino instance. */
export function censorValue(value: unknown, path: readonly string[]): unknown {
  const key = path[path.length - 1]
  if (typeof value === 'string' && key !== undefined && URL_KEYS.has(key)) {
    const mark = value.indexOf('?')
    const cleaned = redactUrl(value)
    /* No query string is nothing more to hide than a token path segment, so a
     * URL with neither passes through unchanged rather than being replaced by
     * an empty-query stub. */
    return mark < 0 ? cleaned : `${cleaned}?[redacted]`
  }
  return '[redacted]'
}

/** JSON on every environment. A pretty-printer is a developer convenience that
 *  would put a second, unredacted formatting path into the process. */
export function loggerOptions(level: string): FastifyServerOptions['logger'] {
  return {
    level,
    redact: { paths: REDACT_PATHS, censor: censorValue },
    /* The request id is the only handle a user can safely be given for a
     * failure — it correlates their report with this log line and discloses
     * nothing about the system. */
    serializers: {
      req(request: {
        id: string
        method: string
        url: string
        ip: string
        headers: Record<string, unknown>
      }) {
        return {
          id: request.id,
          method: request.method,
          url: redactUrl(request.url),
          ip: request.ip,
        }
      },
    },
  }
}
