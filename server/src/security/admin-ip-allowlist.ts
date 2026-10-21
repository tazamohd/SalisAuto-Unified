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
import { ADMIN_AUTHORITY_MODULES, isPlatformOperator, type RoleId } from '@salis/contract'
import type { Database } from '../db/client'
import { adminIpAllowlist, orgAccessPolicy } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { loadPermissionMatrix } from './permission-matrix'
import { applyUserGrants, loadAccessPolicy, loadUserGrants } from './user-access'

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

/** An IPv4-mapped IPv6 address in its dotted spelling, `::ffff:203.0.113.9`. */
const MAPPED_DOTTED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i
/** The same address in its hexadecimal spelling, `::ffff:cb00:7109`. */
const MAPPED_HEX = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i

/** The address to match on, or null when there is nothing usable.
 *
 *  One transformation, and it earns its place: a dual-stack listener reports
 *  an IPv4 peer as an IPv4-mapped IPv6 address, which PostgreSQL reads as a
 *  perfectly valid IPv6 address — and **PostgreSQL's containment is address-
 *  family aware**, so an IPv4 rule contains no IPv6 address however the two
 *  spell the same host. `203.0.113.0/24` would stop matching the office it
 *  was written for and lock the tenant out of its own organization.
 *  Unwrapping it is the difference between a control and a trap:
 *
 *      select '::ffff:203.0.113.9'::inet <<= '203.0.113.0/24'::cidr  -- false
 *      select '::ffff:cb00:7109'::inet   <<= '203.0.113.0/24'::cidr  -- false
 *      select '203.0.113.9'::inet        <<= '203.0.113.0/24'::cidr  -- true
 *
 *  **Both mapped spellings, not just the dotted one.** An earlier version of
 *  this file unwrapped `::ffff:203.0.113.9` and left `::ffff:cb00:7109` alone,
 *  on the stated belief that PostgreSQL would treat the hexadecimal form as
 *  the IPv4 address it encodes. It does not — the second line above is the
 *  measured answer — so a proxy that emits the hexadecimal spelling would have
 *  locked out administrators who were on an allowed IPv4 network. The two
 *  halves of the hex form are the four octets, which is the one piece of
 *  address arithmetic this module does; `admin-ip-allowlist.test.ts` pins it
 *  against PostgreSQL's own `host()` rendering rather than against itself.
 */
export function normalizeClientIp(ip: string | null | undefined): string | null {
  const value = (ip ?? '').trim()
  if (value === '') return null
  const candidate = unwrapMapped(value)
  return isIP(candidate) === 0 ? null : candidate
}

function unwrapMapped(value: string): string {
  const dotted = MAPPED_DOTTED.exec(value)
  if (dotted?.[1]) return dotted[1]
  const hex = MAPPED_HEX.exec(value)
  if (!hex?.[1] || !hex[2]) return value
  const high = Number.parseInt(hex[1], 16)
  const low = Number.parseInt(hex[2], 16)
  return `${high >>> 8}.${high & 0xff}.${low >>> 8}.${low & 0xff}`
}

/** Is this user one the allowlist may refuse?
 *
 *  **The effective matrix, not the shipped one.** `isIpAllowlistEnforced` in
 *  the contract answers for a role in the table as published, which is what
 *  the admin screen shows and all it can show. It is the wrong question to ask
 *  at sign-in, because this repository authorizes requests with the tenant's
 *  own `rbac_matrix` overlay and the per-user grants on top of it: an
 *  organization may hand `admin` or `settings` to an `accountant`, and that
 *  account then administers the organization for real. Asked statically, the
 *  allowlist would wave exactly that person through — a customized
 *  administrator being the one most worth holding to the office network.
 *
 *  So this resolves the same three reads `app.ts`'s `withAccessContext` does
 *  for every authenticated request, and asks whether any administrative
 *  module is non-empty for this user once they are applied. Each is cached per
 *  organization, and each degrades to the shipped matrix on a failed read, so
 *  a database blip leaves this exactly where the static answer would have been
 *  rather than refusing everyone.
 *
 *  The platform operator is excluded before any of it, which is the
 *  break-glass path and costs no query.
 *
 *  The converse holds too, and is intended: a tenant that revokes every
 *  administrative module from a user has said that user is not an
 *  administrator, and the allowlist stops applying to them. Reaching that
 *  state needs `admin` in the *static* matrix — the grant editor is gated on
 *  it precisely so an edited grant cannot buy authority over grants — so it is
 *  a real administrator deciding to give up administrative access, not an
 *  escape hatch anyone can let themselves through.
 */
export async function isAllowlistSubject(db: Database, principal: Principal): Promise<boolean> {
  const role = principal.role as RoleId
  if (isPlatformOperator(role)) return false

  const matrix = await loadPermissionMatrix(db, principal)
  const policy = await loadAccessPolicy(db, principal)
  const grants = policy.accessModel === 'role' ? {} : await loadUserGrants(db, principal)
  const effective = applyUserGrants(matrix, role, grants, policy.accessModel)

  return ADMIN_AUTHORITY_MODULES.some((mod) => (effective[mod]?.[role] ?? '') !== '')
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
