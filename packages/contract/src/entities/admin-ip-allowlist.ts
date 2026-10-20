/** OC-06 — the per-organization IP allowlist for administrator sign-ins.
 *
 *  **Why this exists a second time.** `Security-Settings` once showed an "IP
 *  Whitelist Enabled" toggle that read from nothing and enforced nothing; it
 *  was removed rather than re-sourced, because a security control that only
 *  renders is worse than an absent one — it is read as protection. The note at
 *  the top of `server/src/routes/security.ts` records that removal. This is the
 *  feature itself: a list the login path actually consults, a switch that
 *  starts off, and a refusal that is audited.
 *
 *  **What it governs.** Only administrative roles (`rbac.ts`'s
 *  `isIpAllowlistEnforced` — today `owner`, `manager` and `test`) and only
 *  while the organization has turned the list on. A technician signing in from
 *  a phone on mobile data is unaffected; that is the point of narrowing it to
 *  the roles that can change the organization.
 *
 *  **The platform operator is never refused by a tenant's list.** That is the
 *  break-glass path, and it is derived in `isIpAllowlistEnforced` rather than
 *  written as an exception in the enforcement code, so there is one place to
 *  read it from and no tenant role can reach it.
 *
 *  **Rules are stored masked.** `10.0.0.5/8` is kept as `10.0.0.0/8`, because
 *  PostgreSQL's `cidr` type stores a network and the list should read back as
 *  what it actually matches. A bare address is a single host (`/32`, or `/128`
 *  for IPv6). The matching itself is PostgreSQL's `<<=`, never hand-rolled
 *  address arithmetic.
 */
import { z } from 'zod'
import { isoDateTime, ulid } from '../primitives'
import { rbacRole } from './rbac-matrix'

/** The widest a valid CIDR can be written.
 *
 *  Not 43. That figure assumed IPv6 is always eight hexadecimal groups (39
 *  characters plus `/128`), but the grammar also allows an embedded
 *  dotted-decimal tail: `ffff:ffff:ffff:ffff:ffff:ffff:255.255.255.255/128`
 *  is 49 characters, entirely valid, and PostgreSQL accepts it. At 43 this
 *  schema refused it before `parseCidrText` or the database saw it, while the
 *  API claimed IPv6 support. The ceiling exists to stop an unbounded string
 *  reaching the parser, not to express the grammar — so it is set to the
 *  longest thing the grammar actually permits. */
const MAX_CIDR_LENGTH = 49

export interface ParsedCidr {
  address: string
  prefix: number
  family: 4 | 6
}

/** Splits `address/prefix` and checks both halves, or returns null.
 *
 *  Syntax only — it does not mask the host bits, because PostgreSQL does that
 *  better than any hand-written bit arithmetic would, and doing it in two
 *  places is how the two answers drift. What this buys is a 400 with a usable
 *  message instead of a 500 out of the driver on `22P02`.
 */
export function parseCidrText(value: string): ParsedCidr | null {
  const parts = value.split('/')
  if (parts.length > 2) return null
  const address = parts[0] ?? ''
  const v4 = z.string().ip({ version: 'v4' }).safeParse(address).success
  const v6 = !v4 && isIpv6(address)
  if (!v4 && !v6) return null
  const family: 4 | 6 = v4 ? 4 : 6
  const max = family === 4 ? 32 : 128
  if (parts.length === 1) return { address, prefix: max, family }
  const written = parts[1] ?? ''
  if (!/^\d{1,3}$/.test(written)) return null
  const prefix = Number(written)
  if (prefix > max) return null
  return { address, prefix, family }
}

/** Is this an IPv6 address?
 *
 *  `z.string().ip({ version: 'v6' })` for the ordinary spellings, plus one
 *  form it does not cover: IPv6 permits a dotted-decimal tail in the last
 *  32 bits, so `ffff:ffff:ffff:ffff:ffff:ffff:255.255.255.255` and
 *  `::ffff:203.0.113.9` are both valid addresses. zod accepts the second and
 *  rejects the first. Node's `isIP` and PostgreSQL's `inet` accept both, and
 *  PostgreSQL is what will store and match the value — a validator stricter
 *  than the database answers 400 for an address the system would have handled
 *  perfectly well.
 *
 *  So: split a trailing dotted quad off, check it as IPv4, and check that the
 *  head with two zero groups in place of that quad is a valid IPv6 address.
 *  That is the grammar's own rule — the tail stands for the final two
 *  groups — rather than a second address regex to keep in step with the
 *  first. */
function isIpv6(address: string): boolean {
  if (z.string().ip({ version: 'v6' }).safeParse(address).success) return true
  const cut = address.lastIndexOf(':')
  if (cut < 0) return false
  const tail = address.slice(cut + 1)
  if (!z.string().ip({ version: 'v4' }).safeParse(tail).success) return false
  return z.string().ip({ version: 'v6' }).safeParse(`${address.slice(0, cut + 1)}0:0`).success
}

export const cidrText = z
  .string()
  .trim()
  .min(1)
  .max(MAX_CIDR_LENGTH)
  .refine((value) => parseCidrText(value) !== null, {
    message:
      'Write an address or a range, for example 203.0.113.9 or 203.0.113.0/24. ' +
      'IPv6 is accepted in the same form.',
  })

export const adminIpAllowlistRuleCreate = z.object({
  cidr: cidrText,
  /** Which office or line this is. Optional, and worth filling in: a list of
   *  bare ranges is unreadable the next time somebody has to decide whether
   *  one of them is still needed. */
  label: z.string().trim().max(120).optional(),
})
export type AdminIpAllowlistRuleCreate = z.infer<typeof adminIpAllowlistRuleCreate>

export const adminIpAllowlistRule = z.object({
  id: ulid,
  /** As stored — masked to its network, so it reads back as what it matches. */
  cidr: z.string(),
  label: z.string().nullable(),
  createdAt: isoDateTime,
})
export type AdminIpAllowlistRule = z.infer<typeof adminIpAllowlistRule>

export const adminIpAllowlistUpdate = z.object({
  enabled: z.boolean(),
})
export type AdminIpAllowlistUpdate = z.infer<typeof adminIpAllowlistUpdate>

export const adminIpAllowlist = z.object({
  enabled: z.boolean(),
  rules: z.array(adminIpAllowlistRule),
  /** The address this very request arrived from, as the server resolved it
   *  (`request.ip`, which honours `TRUST_PROXY` and nothing else). Null when
   *  the request has no usable address at all. */
  currentIp: z.string().nullable(),
  /** Whether `currentIp` matches a rule. The screen's lock-out warning is this
   *  field being false, and it is answered by the server because the server is
   *  the only party that knows which address it sees. */
  currentIpAllowed: z.boolean(),
  /** The roles the list can refuse, so the screen names them rather than
   *  asking an administrator to guess what "admin roles" covers. */
  enforcedRoles: z.array(rbacRole),
})
export type AdminIpAllowlist = z.infer<typeof adminIpAllowlist>

/** The platform operator's break-glass request
 *  (`POST /platform/organizations/:id/admin-ip-allowlist/disable`).
 *
 *  A reason is mandatory, as it is for a suspension: an operator reaching into
 *  a tenant's security configuration is recorded in the platform audit feed,
 *  and a row that says only "the allowlist was turned off" answers none of the
 *  questions anyone will ask of it later. No `version` guard — unlike a status
 *  transition this is a recovery from a lock-out, and refusing it because the
 *  policy row moved would be refusing the one request that unblocks the
 *  tenant. */
export const adminIpAllowlistBreakGlass = z
  .object({
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(500),
  })
  .strict()
export type AdminIpAllowlistBreakGlass = z.infer<typeof adminIpAllowlistBreakGlass>
