/** `GET /metrics`, for an operator's Prometheus — and nobody else.
 *
 *  Off unless `METRICS_TOKEN` is set. When it is, the scrape must carry it as
 *  `Authorization: Bearer <token>`. Every other case — metrics disabled, header
 *  missing, wrong token, a perfectly valid user JWT — answers the ordinary
 *  not-found envelope through `reply.callNotFound()`, so from outside the three
 *  situations are indistinguishable: the endpoint's existence is itself not
 *  disclosed. (Anonymous requests to other unknown paths answer 401 from the
 *  JWT hook; `/metrics` is in app.ts's PUBLIC_PATHS precisely so it can answer
 *  for itself here instead.)
 *
 *  Why a separate token instead of a staff role: a scraper is infrastructure,
 *  it has no tenant, and a JWT would put a tenant id into the scrape path.
 *
 *  Registered on the root instance, not through `app.register`, so the
 *  `onResponse` hook is not encapsulated and sees every route — including the
 *  API routes registered afterwards under their prefix, which inherit root
 *  hooks at the point they are registered. Call it before that registration.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { MetricsRegistry } from './metrics'

export const METRICS_PATH = '/metrics'
const MIN_PRODUCTION_TOKEN_BYTES = 32

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

export function registerMetrics(app: FastifyInstance, opts: { token?: string; production: boolean }): void {
  const token = opts.token?.trim()
  if (!token) return
  if (opts.production && Buffer.byteLength(token, 'utf8') < MIN_PRODUCTION_TOKEN_BYTES) {
    throw new Error(
      `METRICS_TOKEN must be at least ${MIN_PRODUCTION_TOKEN_BYTES} bytes in production; openssl rand -base64 48`,
    )
  }
  const expected = digest(token)
  const registry = new MetricsRegistry()

  app.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url
    if (route === METRICS_PATH) return
    registry.observeRequest({
      method: request.method,
      /* The template, never `request.url`: no ids, no query strings, no
       * tenant data, bounded cardinality. */
      route: route ?? 'unmatched',
      statusCode: reply.statusCode,
      seconds: reply.elapsedTime / 1000,
    })
  })

  app.addHook('onClose', async () => {
    registry.close()
  })

  app.get(METRICS_PATH, async (request, reply) => {
    const match = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '')
    /* Hashing both sides first gives equal-length buffers, so timingSafeEqual
     * never throws and the comparison leaks neither content nor length. */
    if (!match?.[1] || !timingSafeEqual(digest(match[1]), expected)) {
      return reply.callNotFound()
    }
    return reply
      .header('content-type', 'text/plain; version=0.0.4; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(registry.render())
  })
}
