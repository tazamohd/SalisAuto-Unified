import { ROLES, approvalLimit, canApprove } from './rbac'
import type { Role } from './types'

/** Who an amount above `role`'s own ceiling goes to: the role with the lowest
 *  ceiling that still covers `amountSar`, among those that hold approve on
 *  `module`. `null` when `role` has no ceiling, or when nobody above it can.
 *
 *  Derived from the shipped matrix and the ceilings, so the inbox names the
 *  person who can actually decide. The platform administrator and the QA
 *  account are left out: neither works in the workshop. Pass `Infinity` for
 *  "whoever has no ceiling". */
export function nextApproverRole(role: string, module: string, amountSar: number): Role | null {
  const own = approvalLimit(role)
  if (own === null) return null
  const above = (ROLES as readonly Role[]).filter(
    (r) =>
      r.scope !== 'platform' &&
      r.id !== 'test' &&
      (r.limit === null || r.limit > own) &&
      canApprove(r.id, amountSar, module),
  )
  const height = (r: Role) => r.limit ?? Infinity
  return above.reduce<Role | null>((best, r) => (!best || height(r) < height(best) ? r : best), null)
}
