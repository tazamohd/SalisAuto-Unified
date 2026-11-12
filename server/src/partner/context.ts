/** The partner context: how a partner user safely reaches linked workshops.
 *
 *  `withTenant` pins the request to ONE organization. A partner user signs in
 *  under their partner's own home organization (that is what makes sign-in,
 *  sessions, MFA and audit work unchanged), so under `withTenant` alone they
 *  see their own partner and nothing else - which is the safe default. This is
 *  the second, deliberate step: `withPartner` proves the signed-in user is an
 *  ACTIVE member of an ACTIVE partner organization, sets
 *  `app.partner_org_id` for the transaction, and hands the handler a typed
 *  `PartnerContext`. From then on a table that carries a `p_partner` policy
 *  (see `drizzle/0149`, `0152` and `docs/partner-portals/ARCHITECTURE.md`)
 *  answers for the workshops linked to that partner - and only for them.
 *
 *  Four independent fences, each sufficient on its own to keep a partner out
 *  of an unlinked workshop's rows:
 *
 *   1. the principal's scope is `partner`, derived from the role and never
 *      read off a token, so `p_tenant` matches only the partner's own home
 *      organization;
 *   2. `app.partner_org_id` is set HERE, from a `partner_members` row found
 *      under the user's own RLS, never from a header, a claim or a body field;
 *   3. `app_partner_tenants()` returns ACTIVE `partner_workshop_links` for that
 *      partner only - an invite, a decline or a revoke opens nothing;
 *   4. each portal table's `p_partner` policy names `app_partner_tenants()`
 *      itself, so a table nobody wrote a policy for stays closed.
 *
 *  Fail closed everywhere: no membership, a suspended member or partner, a
 *  non-partner scope, all answer 403 before any partner-scoped query runs.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import {
  PARTNER_ROLE_GRANTS,
  partnerCan,
  type PartnerKind,
  type PartnerMemberScope,
  type PartnerModuleId,
  type PartnerRole,
} from '@salis/contract'
import type { Database } from '../db/client'
import { partnerMembers, partnerOrganizations, userMfa, webauthnCredentials } from '../db/schema'
import { applyTenantContext, type Principal, type Tx } from '../db/tenant'
import { ApiError, forbidden } from '../http/errors'

export interface PartnerContext {
  partnerOrgId: string
  partnerKind: PartnerKind
  partnerName: string
  memberId: string
  userId: string
  role: PartnerRole
  approvalLimitHalalas: number | null
  requestLimitHalalas: number | null
  scope: PartnerMemberScope
  mfaRequired: boolean
  /** A confirmed TOTP secret or a registered passkey. */
  mfaEnrolled: boolean
}

export const NOT_A_PARTNER = {
  en: 'This area is for partner organisations. Your account is not a member of one.',
  ar: 'هذه المنطقة لمنشآت الشركاء. حسابك ليس عضواً في أي منشأة.',
}
export const PARTNER_SUSPENDED = {
  en: 'This partner account is suspended. Contact SALIS support.',
  ar: 'حساب الشريك هذا موقوف. تواصل مع دعم سلس.',
}
export const MFA_ENROLMENT_REQUIRED = {
  en: 'Two-step verification is required for partner accounts. Turn it on before continuing.',
  ar: 'التحقق بخطوتين مطلوب لحسابات الشركاء. فعّله قبل المتابعة.',
}

/** Sets the partner GUC for the transaction. Exported for the tests that prove
 *  the policies; handlers call `withPartner`, never this. */
export async function applyPartnerContext(tx: Tx, partnerOrgId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.partner_org_id', ${partnerOrgId}, true)`)
}

export interface WithPartnerOptions {
  /** Let a member who has not enrolled a second factor through. Only the
   *  routes the shell needs in order to send them to enrolment
   *  (`GET /partner/me`) pass it. */
  allowUnenrolled?: boolean
}

/** Runs `fn` in a transaction scoped to `principal` AND to the partner they
 *  are a member of. */
export async function withPartner<T>(
  db: Database,
  principal: Principal,
  fn: (tx: Tx, ctx: PartnerContext) => Promise<T>,
  options: WithPartnerOptions = {},
): Promise<T> {
  if (principal.scope !== 'partner') {
    throw new ApiError('forbidden', NOT_A_PARTNER.en, { messages: NOT_A_PARTNER, field: 'not_a_partner' })
  }
  return db.transaction(async (tx) => {
    const t = tx as Tx
    await applyTenantContext(t, principal)

    const [row] = await t
      .select({
        memberId: partnerMembers.id,
        partnerOrgId: partnerMembers.partnerOrgId,
        role: partnerMembers.partnerRole,
        memberStatus: partnerMembers.status,
        approvalLimitHalalas: partnerMembers.approvalLimitHalalas,
        requestLimitHalalas: partnerMembers.requestLimitHalalas,
        scope: partnerMembers.scope,
        mfaRequired: partnerMembers.mfaRequired,
        kind: partnerOrganizations.kind,
        name: partnerOrganizations.name,
        orgStatus: partnerOrganizations.status,
      })
      .from(partnerMembers)
      .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerMembers.partnerOrgId))
      .where(
        and(
          eq(partnerMembers.userId, principal.userId),
          isNull(partnerMembers.deletedAt),
          isNull(partnerOrganizations.deletedAt),
        ),
      )
      .limit(1)
    if (!row) throw new ApiError('forbidden', NOT_A_PARTNER.en, { messages: NOT_A_PARTNER, field: 'not_a_partner' })
    if (row.memberStatus !== 'active' || row.orgStatus !== 'active') {
      throw new ApiError('forbidden', PARTNER_SUSPENDED.en, { messages: PARTNER_SUSPENDED, field: 'suspended' })
    }

    const [totp] = await t
      .select({ id: userMfa.id })
      .from(userMfa)
      .where(and(eq(userMfa.userId, principal.userId), sql`${userMfa.totpConfirmedAt} is not null`, isNull(userMfa.deletedAt)))
      .limit(1)
    const [passkey] = totp
      ? [undefined]
      : await t
          .select({ id: webauthnCredentials.id })
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.userId, principal.userId), isNull(webauthnCredentials.deletedAt)))
          .limit(1)
    const mfaEnrolled = Boolean(totp || passkey)
    if (row.mfaRequired && !mfaEnrolled && !options.allowUnenrolled) {
      throw new ApiError('forbidden', MFA_ENROLMENT_REQUIRED.en, { messages: MFA_ENROLMENT_REQUIRED, field: 'mfa_enrolment' })
    }

    await applyPartnerContext(t, row.partnerOrgId)
    const ctx: PartnerContext = {
      partnerOrgId: row.partnerOrgId,
      partnerKind: row.kind as PartnerKind,
      partnerName: row.name,
      memberId: row.memberId,
      userId: principal.userId,
      role: row.role as PartnerRole,
      approvalLimitHalalas: row.approvalLimitHalalas,
      requestLimitHalalas: row.requestLimitHalalas,
      scope: { vehicleIds: row.scope.vehicleIds ?? [], ...(row.scope.label ? { label: row.scope.label } : {}) },
      mfaRequired: row.mfaRequired,
      mfaEnrolled,
    }
    return fn(t, ctx)
  })
}

/** Throws unless the member's partner role holds `action` on `module`. The
 *  second layer, after `requirePermission(principal, module, action)` has
 *  checked that the `partner` user role may reach the module at all. */
export function requirePartnerGrant(
  ctx: PartnerContext,
  module: PartnerModuleId,
  action: 'v' | 'c' | 'e' | 'd' | 'a' | 'x',
): void {
  if (!partnerCan(ctx.role, module, action)) {
    throw forbidden(`The ${ctx.role} role may not ${action === 'v' ? 'view' : 'change'} ${module}.`)
  }
}

/** Throws unless this partner is of `kind`. A fleet member reaching an insurer
 *  route is a 403 even if a role string collides; the kind lives on the
 *  partner organization, not on the token. */
export function requirePartnerKind(ctx: PartnerContext, kind: PartnerKind): void {
  if (ctx.partnerKind !== kind) {
    throw forbidden(`This is a ${kind} partner route.`)
  }
}

/** The member's grants as the shell shows them: module → letters. */
export function grantsOf(role: PartnerRole): Record<string, string> {
  return { ...PARTNER_ROLE_GRANTS[role] } as Record<string, string>
}

/** May this member approve an amount? Compares halalas against the member's
 *  OWN limit, where `null` means "approves nothing" - except for the account
 *  owner. */
export function mayApproveHalalas(ctx: PartnerContext, amountHalalas: number): boolean {
  // The account owner is the one role with no per-person ceiling: the owner is
  // who sets everyone else's.
  if (ctx.role === 'partner_owner') return true
  return ctx.approvalLimitHalalas !== null && amountHalalas <= ctx.approvalLimitHalalas
}
