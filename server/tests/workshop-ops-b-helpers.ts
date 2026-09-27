/** Shared request helpers for the BLK-013 wave 2 pack AD suites (VIN decoder,
 *  towing, vehicle health, video estimates, OEM subscriptions). Not a test
 *  file itself — `vitest.config.ts` only collects `*.test.ts`. */
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import type { Tx } from '../src/db/tenant'
import type { Harness } from './harness'

export function requester(app: FastifyInstance) {
  const send = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
    })
  return {
    get: (url: string, bearer: string) => send('GET', url, bearer),
    post: (url: string, bearer: string, body: unknown = {}) => send('POST', url, bearer, body),
    patch: (url: string, bearer: string, body: unknown, headers: Record<string, string> = {}) =>
      send('PATCH', url, bearer, body, headers),
    del: (url: string, bearer: string) => send('DELETE', url, bearer),
  }
}

/** Writes fixture rows across RLS in a platform-scoped transaction — the same
 *  approach `inspection-findings.test.ts` takes for rows no route creates. */
export function asPlatform<T>(harness: Harness, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withAuthPlane(harness.handle.db, fn)
}
