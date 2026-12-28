/** Request-URL redaction in the structured logger (N-04).
 *
 *  The leak this closes: roughly a dozen route error helpers log
 *  `{ path: request.url }` at `warn` — `auth/routes.ts:264`,
 *  `routes/payments.ts:768`, `routes/messaging.ts:52`, `routes/crm.ts:70` and
 *  the rest — and `request.url` carries the query string. A recovery token
 *  travels as `?token=<challengeId>.<code>`, so those lines put a live
 *  credential in the log, at the level most likely to be kept and forwarded.
 *
 *  The fix is deliberately *not* a blanket censor: "a caller was refused on
 *  [redacted]" is not actionable, and the route is the reason the line exists.
 *  So `censorValue` keeps the path and drops the query string for the keys
 *  that hold a URL, and redacts everything else outright. Both halves are
 *  load-bearing and both are checked here — the first against
 *  over-redaction, the second against under-redaction.
 *
 *  Checked directly and through a real logger, because the two layers can fail
 *  independently: `censorValue` can be correct while `REDACT_PATHS` never
 *  routes a key to it, and the paths can be right while the censor mangles the
 *  value. The end-to-end cases go through `Fastify({ logger: … })`, which is
 *  the production construction path, rather than a hand-built pino — so a
 *  future change to `loggerOptions` that fastify rejects fails here too.
 */
import Fastify, { type FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { censorValue, loggerOptions } from '../src/logger'

/** The log lines one app wrote, parsed. */
interface Captured {
  app: FastifyInstance
  lines: () => Record<string, any>[]
}

const opened: FastifyInstance[] = []

/** A real fastify logger built from `loggerOptions`, writing to memory. */
function capturing(): Captured {
  const raw: string[] = []
  const app = Fastify({
    logger: {
      ...(loggerOptions('info') as Record<string, unknown>),
      stream: { write: (chunk: string) => raw.push(chunk) },
    } as never,
  })
  opened.push(app)
  return {
    app,
    lines: () =>
      raw
        .join('')
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as Record<string, any>),
  }
}

afterEach(async () => {
  while (opened.length > 0) await opened.pop()?.close()
})

describe('censorValue — the replacement itself', () => {
  it('keeps the path and drops the query string for a URL key', () => {
    expect(censorValue('/api/v1/auth/reset?token=01JABC.123456', ['path'])).toBe(
      '/api/v1/auth/reset?[redacted]',
    )
  })

  it('passes a URL with no query string through unchanged', () => {
    /* Nothing to hide, so no stub: an empty-query marker would make every
     * ordinary refusal line read as though something had been removed. */
    expect(censorValue('/api/v1/auth/login', ['path'])).toBe('/api/v1/auth/login')
  })

  it('redacts the first "?" onwards, not the last', () => {
    /* A query string may itself contain an encoded "?", and everything after
     * the first one is query. Slicing at the last would leak the rest. */
    expect(censorValue('/a?b=1?c=2', ['path'])).toBe('/a?[redacted]')
  })

  it('keeps an empty path when the URL is nothing but a query string', () => {
    expect(censorValue('?token=secret', ['path'])).toBe('?[redacted]')
  })

  it('redacts a non-URL key outright, whatever its value looks like', () => {
    /* The URL treatment is keyed on the *name*, not on the shape of the
     * value — so a password that happens to contain "?" is not half-kept. */
    expect(censorValue('hunter2?notaquery', ['password'])).toBe('[redacted]')
    expect(censorValue('Bearer abc', ['req', 'headers', 'authorization'])).toBe('[redacted]')
  })

  it('redacts a bearer token carried as a path segment and keeps the route', () => {
    expect(censorValue('/api/v1/public/estimates/01JTOKEN.abcdef/sign', ['path'])).toBe(
      '/api/v1/public/estimates/[redacted]/sign',
    )
    expect(censorValue('/api/v1/auth/invite/01JINVITE.secret/accept', ['path'])).toBe(
      '/api/v1/auth/invite/[redacted]/accept',
    )
    expect(censorValue('/api/v1/public/waiting-room/wr-secret', ['path'])).toBe(
      '/api/v1/public/waiting-room/[redacted]',
    )
    expect(censorValue('/api/v1/public/vehicle-history/vh-secret', ['url'])).toBe(
      '/api/v1/public/vehicle-history/[redacted]',
    )
  })

  it('redacts a token path segment and a query string together', () => {
    expect(
      censorValue('/api/v1/public/estimates/01JTOKEN.abcdef?token=query-secret', ['path']),
    ).toBe('/api/v1/public/estimates/[redacted]?[redacted]')
  })

  it('redacts a token path segment inside an absolute URL too', () => {
    expect(
      censorValue('https://app.salisauto.app/api/v1/auth/invite/01JINVITE.secret', ['url']),
    ).toBe('https://app.salisauto.app/api/v1/auth/invite/[redacted]')
  })

  it('reads the last path segment, so a nested req.url is still a URL key', () => {
    expect(censorValue('/api/v1/jobs?q=secret', ['req', 'url'])).toBe('/api/v1/jobs?[redacted]')
  })

  it('redacts a non-string value even under a URL key', () => {
    /* `path` is only conventionally a URL. A number, an object or a null under
     * that name is not one, and must not be returned as-is by a function whose
     * job is to remove things. */
    expect(censorValue(42, ['path'])).toBe('[redacted]')
    expect(censorValue({ nested: 'object' }, ['path'])).toBe('[redacted]')
    expect(censorValue(null, ['path'])).toBe('[redacted]')
    expect(censorValue(undefined, ['path'])).toBe('[redacted]')
  })

  it('redacts when the path array is empty, rather than throwing', () => {
    /* Fail closed on a shape it did not expect. */
    expect(censorValue('/a?b=c', [])).toBe('[redacted]')
  })

  it('matches the censor signature pino actually calls it with', () => {
    /* pino types the censor as `(value: unknown, path: string[]) => unknown`
     * and fast-redact passes the key path, with `null` in the slot a wildcard
     * matched (`*.password` arrives as `[null, 'password']`). Reading the last
     * element rather than indexing a fixed position is what makes that safe,
     * and this is the case that would break a positional implementation. */
    expect(censorValue('secret', [null as unknown as string, 'password'])).toBe('[redacted]')
  })
})

describe('the logger as constructed for production', () => {
  it('strips the query string from a `path` binding and keeps the route', async () => {
    const { app, lines } = capturing()
    /* Exactly the shape of `authFailureReply` and its dozen siblings. */
    app.log.warn({ path: '/api/v1/auth/reset-password?token=01JCHALLENGE.483921' }, 'refused')

    const [line] = lines()
    expect(line!.path).toBe('/api/v1/auth/reset-password?[redacted]')
    expect(line!.msg).toBe('refused')
    /* The credential, by both halves, is gone from the whole line. */
    expect(JSON.stringify(line)).not.toContain('483921')
    expect(JSON.stringify(line)).not.toContain('01JCHALLENGE')
  })

  it('leaves a `path` binding with no query string fully readable', async () => {
    const { app, lines } = capturing()
    app.log.warn({ path: '/api/v1/jobs/01JOB/assign' }, 'permission refused')

    expect(lines()[0]!.path).toBe('/api/v1/jobs/01JOB/assign')
  })

  it('still redacts the non-URL keys outright', async () => {
    const { app, lines } = capturing()
    app.log.info({ user: { password: 'hunter2', refreshToken: 'rt-abc' } }, 'wildcards')

    const [line] = lines()
    expect(line!.user).toEqual({ password: '[redacted]', refreshToken: '[redacted]' })
    expect(JSON.stringify(line)).not.toContain('hunter2')
    expect(JSON.stringify(line)).not.toContain('rt-abc')
  })

  it('does not touch a `path` nested under another key', async () => {
    const { app, lines } = capturing()
    /* `'path'` is a top-level redact path, so it addresses the log bindings it
     * was added for and not, say, `archive.ts`'s file records or the AI
     * assistant's `after: { path }` audit payload. Asserted because the
     * alternative spelling (`'*.path'`) would have censored those, and a
     * filesystem path with no "?" would then have been returned *unchanged* by
     * `censorValue` — quietly wrong in both directions. */
    app.log.info({ after: { path: '/var/backups/2026-11-15.tar?notaquery' } }, 'audit')

    expect(lines()[0]!.after).toEqual({ path: '/var/backups/2026-11-15.tar?notaquery' })
  })

  it('redacts a nested req.url, and the serializer and the censor compose', async () => {
    const { app, lines } = capturing()
    /* The two layers meet here. `serializers.req` splits the query off, and
     * `'req.url'` in REDACT_PATHS then sends the already-clean value through
     * `censorValue`, which must pass it through rather than stamp
     * "?[redacted]" onto a URL that no longer has a query string. If the
     * serializer were ever dropped, the redact path alone still removes the
     * query — which is the belt the serializer stopped being. */
    app.log.warn(
      {
        req: {
          id: 'req-1',
          method: 'GET',
          url: '/api/v1/auth/invite/01JCHALLENGE.483921?next=/dashboard',
          ip: '127.0.0.1',
          headers: { authorization: 'Bearer leaked' },
        },
      },
      'request failed',
    )

    const [line] = lines()
    expect(line!.req.url).toBe('/api/v1/auth/invite/[redacted]')
    expect(line!.req.id).toBe('req-1')
    expect(JSON.stringify(line)).not.toContain('01JCHALLENGE')
    expect(JSON.stringify(line)).not.toContain('483921')
    expect(JSON.stringify(line)).not.toContain('next=/dashboard')
    expect(JSON.stringify(line)).not.toContain('Bearer leaked')
  })

  it('keeps the query string out of the automatic request log', async () => {
    const { app, lines } = capturing()
    app.get('/probe', async () => ({ ok: true }))
    await app.ready()

    const response = await app.inject({ method: 'GET', url: '/probe?token=01JX.999111' })
    expect(response.statusCode).toBe(200)

    /* Whatever fastify logged about this request — the incoming-request line
     * and anything bound to it — carries no query string. This is the one case
     * where the request object is real rather than hand-built. */
    const everything = JSON.stringify(lines())
    expect(everything).not.toContain('999111')
    expect(everything).toContain('/probe')
  })

  it('keeps a token path segment out of the automatic request log', async () => {
    const { app, lines } = capturing()
    app.get('/api/v1/public/estimates/:token/sign', async () => ({ ok: true }))
    await app.ready()

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/public/estimates/01JAPPROVAL.secret123/sign',
    })
    expect(response.statusCode).toBe(200)

    const everything = JSON.stringify(lines())
    expect(everything).not.toContain('01JAPPROVAL')
    expect(everything).not.toContain('secret123')
    expect(everything).toContain('/api/v1/public/estimates/[redacted]/sign')
  })

  it('redacts a token path segment in a `path` binding', async () => {
    const { app, lines } = capturing()
    app.log.warn({ path: '/api/v1/public/waiting-room/wr-secret' }, 'refused')

    const [line] = lines()
    expect(line!.path).toBe('/api/v1/public/waiting-room/[redacted]')
    expect(JSON.stringify(line)).not.toContain('wr-secret')
  })
})
