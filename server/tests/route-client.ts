/** A request helper addressed by route *pattern*.
 *
 *  Call sites name the route exactly as it is registered —
 *  `'/api/v1/procurement/requisitions/:id/reject'` — and pass the parameters
 *  separately. Two reasons:
 *
 *  - a reader sees which endpoint a test exercises without reverse-engineering
 *    a template literal;
 *  - `tools/docs` links tests to endpoints by finding the registered path as a
 *    string literal in the spec file. A template literal (`${API}/x/${id}`)
 *    reaches the endpoint at runtime and is invisible to that catalogue, which
 *    is why it under-reported what the suites actually exercise.
 *
 *  A missing parameter throws rather than sending `:id` literally, which would
 *  otherwise come back as a plausible-looking 404. */
import { expect } from 'vitest'
import type { RoleId } from '@salis/contract'
import type { Harness, TokenOverrides } from './harness'

export interface Reply {
  status: number
  body: any
  text: string
  headers: Record<string, string | string[] | number | undefined>
}

export interface SendOptions {
  query?: Record<string, string | number | boolean>
  headers?: Record<string, string>
}

type Params = Record<string, string>

export function fill(pattern: string, params: Params = {}): string {
  return pattern.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`route ${pattern}: missing parameter "${name}"`)
    return encodeURIComponent(value)
  })
}

export function client(harness: Harness) {
  return (role: RoleId, overrides: Partial<TokenOverrides> = {}) => {
    async function send(
      method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
      pattern: string,
      params: Params | undefined,
      body: unknown,
      options: SendOptions = {},
    ): Promise<Reply> {
      const token = await harness.token(role, overrides)
      const query = options.query
        ? `?${new URLSearchParams(
            Object.entries(options.query).map(([key, value]): [string, string] => [key, String(value)]),
          ).toString()}`
        : ''
      const response = await harness.app.inject({
        method,
        url: `${fill(pattern, params)}${query}`,
        headers: {
          authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...options.headers,
        },
        ...(body === undefined ? {} : { payload: body as object }),
      })
      let parsed: unknown = undefined
      try {
        parsed = response.json()
      } catch {
        parsed = undefined
      }
      return {
        status: response.statusCode,
        body: parsed,
        text: response.body,
        headers: response.headers as Reply['headers'],
      }
    }
    return {
      get: (pattern: string, params?: Params, options?: SendOptions) =>
        send('GET', pattern, params, undefined, options),
      post: (pattern: string, params: Params | undefined, body?: unknown, options?: SendOptions) =>
        send('POST', pattern, params, body ?? {}, options),
      put: (pattern: string, params: Params | undefined, body: unknown, options?: SendOptions) =>
        send('PUT', pattern, params, body, options),
      patch: (pattern: string, params: Params | undefined, body: unknown, options?: SendOptions) =>
        send('PATCH', pattern, params, body, options),
      delete: (pattern: string, params?: Params, body?: unknown, options?: SendOptions) =>
        send('DELETE', pattern, params, body, options),
    }
  }
}

/** Asserts a status with the body in the failure message, and returns the body. */
export function expectStatus(reply: Reply, status: number) {
  expect(reply.status, reply.text).toBe(status)
  return reply.body
}

let keySeq = 0
/** A fresh Idempotency-Key (8–128 chars). */
export function idemKey(prefix = 'gv1'): string {
  keySeq += 1
  return `${prefix}-${Date.now()}-${keySeq}-${Math.random().toString(36).slice(2, 8)}`
}

/** The audit rows for one record, newest first, through the audit-log API. */
export async function auditFor(
  api: ReturnType<ReturnType<typeof client>>,
  entityId: string,
  action?: string,
): Promise<{ action: string; entity: string; entityId: string; actorRole: string; reason: string | null }[]> {
  const reply = await api.get('/api/v1/audit-log', undefined, {
    query: { limit: 200, ...(action ? { q: action } : {}) },
  })
  expect(reply.status, reply.text).toBe(200)
  return (reply.body.entries as { entityId: string; action: string; entity: string; actorRole: string; reason: string | null }[])
    .filter((entry) => entry.entityId === entityId)
}
