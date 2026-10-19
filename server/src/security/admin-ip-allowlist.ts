/** OC-06 — does this administrator's address pass the organization's list?
 *
 *  One module, read from two places: the sign-in path (`auth/service.ts`,
 *  where it refuses) and the admin surface (`routes/security.ts`, where it
 *  reports, so the screen can warn an administrator who is about to lock
 *  themselves out). Both ask the same question of the same SQL, because a
 *  warning derived differently from the refusal is a warning that will one day
 *  be wrong in the reassuring direction.
 *
 *  **The address comes from `request.ip` and nowhere else.** Fastify resolves
 *  that from the socket peer unless `env.TRUST_PROXY` names the proxies whose
 *  `X-Forwarded-For` may be believed — the S0-T10 arrangement documented on
 *  `TRUST_PROXY` in `env.ts`, where the default is to trust nothing. Reading
 *  the header here instead would hand every client an allow-listed address of
 *  its own choosing, which is the one failure mode that makes this feature
 *  worse than not having it. There is no header access in this file.
 *
 *  **Matching is PostgreSQL's.** `$ip::inet <<= cidr` on a `cidr` column: the
 *  database masks, compares and keeps the two address families apart. Nothing
 *  here parses an address into bits. The one thing this module does to an
 *  address is unwrap the IPv4-mapped IPv6 form — see `normalizeClientIp`.
 *
 *  **It fails closed.** No usable address, or an address the database cannot
 *  read as an `inet`, is a refusal while the list is on, not a pass: "we could
 *  not tell where this came from" is not evidence that it came from the
 *  office.
 */
import { isIP } from 'node:net'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { adminIpAllowlist, orgAccessPolicy } from '../db/schema'
import type { Tx } from '../db/tenant'

/** What the list says about one address, for one organization. */
export interface AllowlistVerdict {
  /** Whether the organization has turned the list on at all. */
  enabled: boolean
  /** Whether `ip` matches a rule. Answered whatever `enabled` says, because
   *  the admin screen needs it most while the list is still off — that is when
   *  somebody is deciding whether turning it on is safe. */
  allowed: boolean
  /** The address the verdict is about, normalised, or null when the request
   *  carried none this module could use. */
  ip: string | null
}

/** The address to match on, or null when there is nothing usable.
 *
 *  Only one transformation, and it earns its place: a dual-stack listener
 *  reports an IPv4 peer as `::ffff:203.0.113.9`, which PostgreSQL reads as a
 *  perfectly valid IPv6 address — and an IPv6 address is contained in no IPv4
 *  range, so `203.0.113.0/24` would stop matching the office it was written
 *  for and lock the tenant out of its own organization. Unwrapping it is the
 *  difference between a control and a trap. (An IPv4-mapped address written
 *  with the embedded half in hex, `::ffff:cb00:7109`, is left alone: it is the
 *  same address, PostgreSQL knows that, and guessing at it in string form is
 *  exactly the hand-rolled arithmetic this module avoids.)
 */
export function normalizeClientIp(ip: string | null | undefined): string | null {
  const value = (ip ?? '').trim()
  if (value === '') return null
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value)
  const candidate = mapped?.[1] ?? value
  return isIP(candidate) === 0 ? null : candidate
}

/** Reads the switch and tests the address, in the caller's own transaction.
 *
 *  The transaction matters: the sign-in path calls this under the signing-in
 *  user's tenant context, so `p_tenant` already narrows both reads to that
 *  user's organization and `orgId` here is a predicate rather than the whole
 *  protection. `coalesce` is what makes "no policy row" mean off — the shipped
 *  behaviour — rather than an absent row denying every administrator.
 */
export async function evaluateAdminIpAllowlist(
  tx: Tx,
  orgId: string,
  ip: string | null,
): Promise<AllowlistVerdict> {
  const [policy] = await tx
    .select({ enabled: orgAccessPolicy.adminIpAllowlistEnabled })
    .from(orgAccessPolicy)
    .where(and(eq(orgAccessPolicy.orgId, orgId), isNull(orgAccessPolicy.deletedAt)))
    .limit(1)
  const enabled = policy?.enabled ?? false

  if (ip === null) return { enabled, allowed: false, ip: null }

  const [match] = await tx
    .select({ id: adminIpAllowlist.id })
    .from(adminIpAllowlist)
    .where(
      and(
        eq(adminIpAllowlist.orgId, orgId),
        isNull(adminIpAllowlist.deletedAt),
        /* PostgreSQL's "contained within or equals". The cast is on a value
         * this process resolved from the socket (or from a proxy it was
         * configured to trust), and `normalizeClientIp` has already proved it
         * parses as an address, so the cast cannot fail on caller input. */
        sql`${ip}::inet <<= ${adminIpAllowlist.cidr}`,
      ),
    )
    .limit(1)

  return { enabled, allowed: !!match, ip }
}

/** Does the list refuse this sign-in? True only when the organization turned
 *  it on and the address does not match — including the no-address case, which
 *  `evaluateAdminIpAllowlist` reports as not allowed. */
export function refusesSignIn(verdict: AllowlistVerdict): boolean {
  return verdict.enabled && !verdict.allowed
}
