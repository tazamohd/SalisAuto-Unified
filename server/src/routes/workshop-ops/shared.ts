/** Helpers shared by the pack-AC routes (BLK-013 wave 2).
 *
 *  HTTP helpers only. The raw-SQL read these routes once shared (`rows`) is
 *  gone from here: each module's repository keeps its own (for example
 *  `modules/service-bays/service-bays.repository.ts`). */
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ModuleId } from '@salis/contract'
import type { z } from 'zod'
import type { Principal } from '../../db/tenant'
import { badRequest } from '../../http/errors'
import { collectionByKey, type CollectionDef } from '../../registry'
import { hasPermission, requirePermission, type GrantAction } from '../../security/permissions'

/** The driver returns bigint sums as strings and counts as numbers. */
export function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export function def(key: string): CollectionDef {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** Passes when the principal holds ANY of the listed grants; otherwise throws
 *  the ordinary 403 for the first. Used where one act is legitimately done by
 *  roles the matrix gives different letters — recording a walkaround is the
 *  front desk's `c` at the counter and the technician's `e` in the bay, the
 *  same reasoning `POST /jobs/:id/transition` applies to `e`/`a`. */
export function requireAnyPermission(
  principal: Principal,
  grants: readonly (readonly [ModuleId, GrantAction])[],
): void {
  if (grants.some(([module, act]) => hasPermission(principal, module, act))) return
  const [first] = grants
  if (first) requirePermission(principal, first[0], first[1])
}

export function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown, fallback: string): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

/** The 503 envelope every unconfigured integration answers with, so a client
 *  handles one shape for the OBD bridge, messaging and vision alike. */
export function unavailable(
  reply: FastifyReply,
  request: FastifyRequest,
  error: { message: string; detail: string; requires: readonly string[] },
) {
  request.log.warn({ path: request.url, requires: error.requires }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}
