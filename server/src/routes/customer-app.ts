/** The customer app's own endpoints (BLK-013, NS7 portal): the wallet's saved
 *  payment methods, the customer inbox, the marketplace catalogue, and the
 *  customer's own insurance cover, claims and incidents.
 *
 *  Orders has no route here on purpose: a customer's job cards, estimates and
 *  invoices are already served by the `jobs` / `estimates` / `invoices`
 *  collections, narrowed to the customer by `drizzle/0014`'s `r_self`. A second
 *  read of the same rows would be a second place for the scoping to go wrong.
 *
 *  **Who may call what.**
 *
 *   - Wallet, inbox, insurance and loans are the customer's own and nobody
 *     else's. All four require `portalcustomer:v` *and* the `self` scope — a member of
 *     staff holding `portalcustomer:v` (owner, manager, advisor, front desk,
 *     call centre, super admin) is refused with 403, not served an empty list:
 *     their scope is not narrowed by a customer, so RLS alone would hand them
 *     *every* customer's inbox. The payment-token table additionally refuses
 *     every non-self scope at the database (`r_holder_only`), so a later route
 *     that forgot this check still could not read a token reference. Insurance
 *     narrows under `r_self` (`insurance_policies.customer_id`, and claims and
 *     incidents through 0062), so this route restates the customer filter in
 *     SQL the same way the marketplace restates its visibility predicates.
 *   - Filing a notification into a customer's inbox is a staff act, gated on
 *     `crm:c` — messaging a customer is customer-relationship work, and the
 *     roles holding it (owner, manager, advisor, call centre) are the ones who
 *     talk to customers.
 *   - The marketplace is readable on `portalcustomer:v`, so staff can see what
 *     their customers see. Switching an item's customer visibility is gated on
 *     the module that already owns the item: `inventory:e` for a part,
 *     `estimates:e` for a canned-job package (its own module since item 5).
 *
 *  **What is deliberately absent.** A wallet *balance*: there is no stored
 *  value, top-up or ledger anywhere in this schema (loyalty points belong to a
 *  different capability), so the wallet reports `balanceTracked: false` rather
 *  than a zero. Checkout and payment: the marketplace browses real catalogue
 *  rows, and booking a service goes through the existing, real appointment flow
 *  — there is no cart, order or charge, so none is faked here. Filing an
 *  insurance claim from the portal: the customer role holds no `insurance:c`
 *  (F-034), so the overview reports `canFileClaim: false` and the screen shows
 *  no control rather than one that would 403. Recording an incident is a
 *  different act from filing a claim: the customer reports what happened
 *  (`POST /customer-app/insurance/incidents`), the server stamps their own
 *  customer id, allocates the org's `INS-INC` number, and writes a
 *  `source: 'customer'` case event. Adjudication, repair authorisation and the
 *  claim itself stay on the staff workspace.
 */
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  cardDataKeysIn,
  catalogueVisibilityUpdate,
  containsPanLikeDigits,
  customerInsuranceIncidentCreate,
  customerNotificationCreate,
  paymentTokenAttach,
  type CustomerLoanView,
  type CustomerNotificationView,
  type MarketplaceItem,
  type PaymentMethodView,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { nextDocumentCode } from '../db/document-sequences'
import {
  cannedJobs,
  customerNotifications,
  customers,
  insuranceCaseEvents,
  insuranceClaims,
  insuranceIncidents,
  insurancePolicies,
  loanContracts,
  parts,
  paymentTokens,
  services,
} from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { ApiError, badRequest, forbidden, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import type { IntegrationConfig } from '../integrations/config'
import {
  PaymentTokeniserUnavailable,
  paymentTokeniserStatus,
  type PaymentTokeniser,
} from '../integrations/payments'
import { announceFiled, fileCustomerNotification } from '../notifications/customer-inbox'
import { requirePermission } from '../security/permissions'

export interface CustomerAppDeps {
  db: Database
  tokeniser: PaymentTokeniser
  config: IntegrationConfig
}

/** The customer's own surface: the portal grant *and* the self scope. */
function requireCustomer(principal: Principal, what: string): void {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden(`${what} belong to the customer's own account and are not readable by staff.`)
  }
}

/** A self-scoped account with no customer link owns nothing, so it may not
 *  create anything that would need an owner. Reads still answer (empty), which
 *  is `r_self`'s fail-closed behaviour. */
function requireLinkedCustomer(principal: Principal): string {
  if (!principal.customerId) {
    throw forbidden('This account is not linked to a customer record.')
  }
  return principal.customerId
}

function unavailable(reply: FastifyReply, request: FastifyRequest, error: PaymentTokeniserUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

type TokenRow = typeof paymentTokens.$inferSelect

/** The token as the customer's own app sees it. `tokenRef` is never served —
 *  the device has no use for it — and never copied into the audit log. */
function presentToken(row: TokenRow): PaymentMethodView {
  return {
    id: row.id,
    provider: row.provider,
    brand: row.brand ?? null,
    last4: row.last4 ?? null,
    label: row.label ?? null,
    status: row.status === 'removed' ? 'removed' : 'active',
    mock: row.mock,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

type InboxRow = typeof customerNotifications.$inferSelect

function presentNotification(row: InboxRow): CustomerNotificationView {
  return {
    id: row.id,
    category: row.category as CustomerNotificationView['category'],
    title: row.title,
    body: row.body,
    link: row.link ?? null,
    read: row.readAt !== null,
    readAt: row.readAt ? new Date(row.readAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

const LAST4 = /^[0-9]{4}$/

export function registerCustomerAppRoutes(app: FastifyInstance, deps: CustomerAppDeps): void {
  /* ───────────────────────────────────────────────────────────── wallet */

  app.get('/customer-app/wallet', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const methods = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(paymentTokens)
        .where(and(eq(paymentTokens.status, 'active'), isNull(paymentTokens.deletedAt)))
        .orderBy(desc(paymentTokens.createdAt)),
    )
    const status = paymentTokeniserStatus(deps.config, deps.tokeniser)
    return {
      methods: methods.map(presentToken),
      tokeniser: { ...status, transport: deps.tokeniser.name },
      /* No stored value, top-up or ledger exists anywhere in this schema, so
       * there is no balance to report — named, not zeroed. */
      balanceTracked: false,
    }
  })

  app.post('/customer-app/wallet/tokens', async (request, reply) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const customerId = requireLinkedCustomer(principal)

    /* Card fields are refused by name before anything else reads the body, so
     * the refusal says what was wrong and never echoes the value back. */
    const cardKeys = cardDataKeysIn(request.body)
    if (cardKeys.length > 0) {
      throw badRequest(
        `Card data is never accepted by this API (${cardKeys.join(', ')}). ` +
          "Enter the card in the payment provider's own field and send its session token.",
        cardKeys[0],
      )
    }
    const parsed = paymentTokenAttach.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid payment method.', issue?.path.join('.'))
    }

    let result
    try {
      result = await deps.tokeniser.tokenise({ sessionToken: parsed.data.sessionToken, customerId })
    } catch (error) {
      if (error instanceof PaymentTokeniserUnavailable) return unavailable(reply, request, error)
      throw error
    }
    /* The tokeniser is trusted to hold the card, not to be right about what it
     * sends back. Anything that looks like a card number, or a "last four" that
     * is not four digits, is refused rather than stored. */
    if (
      containsPanLikeDigits(result.tokenRef) ||
      containsPanLikeDigits(result.provider) ||
      (result.brand !== null && containsPanLikeDigits(result.brand)) ||
      (result.last4 !== null && !LAST4.test(result.last4))
    ) {
      throw new ApiError(
        'external_dependency_unavailable',
        'The payment tokeniser returned a value that looks like card data. Nothing was saved.',
      )
    }

    const saved = await withTenant(deps.db, principal, async (tx) => {
      /* Idempotent: the same provider reference for the same customer is one
       * saved method, not two. */
      const [existing] = await tx
        .select()
        .from(paymentTokens)
        .where(
          and(
            eq(paymentTokens.provider, result.provider),
            eq(paymentTokens.tokenRef, result.tokenRef),
            eq(paymentTokens.status, 'active'),
          ),
        )
        .limit(1)
      if (existing) return { row: existing, created: false }

      const [row] = await tx
        .insert(paymentTokens)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          customerId,
          provider: result.provider,
          tokenRef: result.tokenRef,
          brand: result.brand,
          last4: result.last4,
          label: parsed.data.label ?? null,
          status: 'active',
          mock: result.mock,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Payment method')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'payment_token',
        entityId: row.id,
        /* The presented view — no token reference in the audit log, which
         * staff read. */
        after: presentToken(row),
        ...metaOf(request),
      })
      return { row, created: true }
    })

    reply.code(saved.created ? 201 : 200)
    return presentToken(saved.row)
  })

  app.delete('/customer-app/wallet/tokens/:id', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const { id } = request.params as { id: string }

    const found = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select()
        .from(paymentTokens)
        .where(and(eq(paymentTokens.id, id), eq(paymentTokens.status, 'active')))
        .limit(1)
      return row ?? null
    })
    /* Another customer's token and an absent one read the same: 404. */
    if (!found) throw notFound('Payment method')

    /* Ask the provider to forget the card. When no provider is configured the
     * removal still happens here — the app will never offer the method again —
     * and the response says plainly that the provider was not told. */
    let providerDetached = false
    try {
      providerDetached = (await deps.tokeniser.detach(found.tokenRef)).detached
    } catch (error) {
      if (!(error instanceof PaymentTokeniserUnavailable)) throw error
    }

    const removed = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .update(paymentTokens)
        .set({ status: 'removed', removedAt: new Date(), updatedBy: principal.userId })
        .where(and(eq(paymentTokens.id, found.id), eq(paymentTokens.status, 'active')))
        .returning()
      if (!row) throw notFound('Payment method')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'payment_token',
        entityId: row.id,
        before: presentToken(found),
        after: { ...presentToken(row), providerDetached },
        ...metaOf(request),
      })
      return row
    })
    return { ...presentToken(removed), providerDetached }
  })

  /* ────────────────────────────────────────────────────────────── inbox */

  app.get('/customer-app/notifications', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(customerNotifications)
        .where(isNull(customerNotifications.deletedAt))
        .orderBy(desc(customerNotifications.createdAt))
        .limit(200)
      /* Counted by the database over the whole inbox, not over the page (§A10). */
      const [counts] = (await tx.execute(sql`
        select count(*)::int as total,
               count(*) filter (where ${customerNotifications.readAt} is null)::int as unread
          from ${customerNotifications}
         where ${customerNotifications.deletedAt} is null
      `)) as unknown as { total: number; unread: number }[]
      return {
        notifications: rows.map(presentNotification),
        total: Number(counts?.total ?? 0),
        unread: Number(counts?.unread ?? 0),
        /* Nothing sends a push; the in-app inbox is the only delivery. */
        pushDelivery: false,
      }
    })
  })

  app.post('/customer-app/notifications/:id/read', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(customerNotifications)
        .where(and(eq(customerNotifications.id, id), isNull(customerNotifications.deletedAt)))
        .limit(1)
      if (!before) throw notFound('Notification')
      /* Marking an already-read notification read again is a no-op, not a
       * second timestamp: the first read is when it was read. */
      if (before.readAt) return presentNotification(before)
      const [after] = await tx
        .update(customerNotifications)
        .set({ readAt: new Date(), updatedBy: principal.userId })
        .where(eq(customerNotifications.id, before.id))
        .returning()
      if (!after) throw notFound('Notification')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'customer_notification',
        entityId: after.id,
        before: { readAt: null },
        after: { readAt: after.readAt },
        ...metaOf(request),
      })
      return presentNotification(after)
    })
  })

  app.post('/customer-app/notifications/read-all', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    return withTenant(deps.db, principal, async (tx) => {
      /* RLS narrows the UPDATE to this customer's own rows; the predicate here
       * only picks the unread ones among them. */
      const updated = await tx
        .update(customerNotifications)
        .set({ readAt: new Date(), updatedBy: principal.userId })
        .where(and(isNull(customerNotifications.readAt), isNull(customerNotifications.deletedAt)))
        .returning({ id: customerNotifications.id })
      if (updated.length > 0) {
        await writeAudit(tx, {
          actor: principal,
          action: 'bulk_update',
          entity: 'customer_notification',
          entityId: null,
          after: { markedRead: updated.length, ids: updated.map((row) => row.id) },
          ...metaOf(request),
        })
      }
      return { updated: updated.length }
    })
  })

  app.post('/customer-app/notifications', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const parsed = customerNotificationCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid notification.', issue?.path.join('.'))
    }
    const input = parsed.data

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* The recipient must be a customer this caller can see — another
       * tenant's customer (or one outside a branch-scoped caller's branch)
       * reads as absent. */
      const [recipient] = await tx
        .select({ id: customers.id })
        .from(customers)
        .where(and(eq(customers.id, input.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!recipient) throw notFound('Customer')
      const filed = await fileCustomerNotification(tx, principal, {
        customerId: recipient.id,
        category: input.category,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'customer_notification',
        entityId: filed.id,
        after: filed,
        ...metaOf(request),
      })
      return filed
    })
    /* After commit: the seam a push transport subscribes to (none does). */
    await announceFiled(row)
    reply.code(201)
    return presentNotification(row)
  })

  /* ──────────────────────────────────────────────────────── marketplace */

  app.get('/customer-app/marketplace', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const serviceRows = await tx
        .select({ id: services.id, label: services.label })
        .from(services)
        .where(isNull(services.deletedAt))
        .orderBy(asc(services.label))
      /* The visibility predicates are stated here as well as in `r_self`: RLS
       * only narrows the customer's scope, and staff previewing this list must
       * see what a customer would, not the whole catalogue. */
      const packageRows = await tx
        .select({
          id: cannedJobs.id,
          name: cannedJobs.name,
          nameAr: cannedJobs.nameAr,
          category: cannedJobs.category,
          description: cannedJobs.description,
          priceHalalas: cannedJobs.priceHalalas,
        })
        .from(cannedJobs)
        .where(and(eq(cannedJobs.customerVisible, true), eq(cannedJobs.active, true), isNull(cannedJobs.deletedAt)))
        .orderBy(asc(cannedJobs.name))
      /* Name, price and whether any is free to sell — never the cost, and
       * never the count on hand. */
      const partRows = await tx
        .select({
          id: parts.id,
          name: parts.name,
          priceHalalas: parts.priceHalalas,
          available: sql<number>`(${parts.onHand} - ${parts.reserved})::int`,
        })
        .from(parts)
        .where(and(eq(parts.customerVisible, true), isNull(parts.deletedAt)))
        .orderBy(asc(parts.name))

      const items: MarketplaceItem[] = [
        ...serviceRows.map((row) => ({
          id: row.id,
          kind: 'service' as const,
          name: row.label,
          nameAr: null,
          category: null,
          description: null,
          /* `services` carries no price. Null, never a zero that reads as free. */
          priceHalalas: null,
          inStock: null,
        })),
        ...packageRows.map((row) => ({
          id: row.id,
          kind: 'package' as const,
          name: row.name,
          nameAr: row.nameAr ?? null,
          category: row.category ?? null,
          description: row.description ?? null,
          priceHalalas: Number(row.priceHalalas),
          inStock: null,
        })),
        ...partRows.map((row) => ({
          id: row.id,
          kind: 'part' as const,
          name: row.name,
          nameAr: null,
          category: null,
          description: null,
          priceHalalas: Number(row.priceHalalas),
          inStock: Number(row.available) > 0,
        })),
      ]
      return {
        items,
        /* Browsing is real; buying is not built. Booking a service goes through
         * the existing appointment flow, and nothing here takes an order or a
         * payment. */
        checkout: false,
      }
    })
  })

  const visibility = (
    segment: 'parts' | 'canned-jobs',
    module: 'inventory' | 'estimates',
    entity: 'part' | 'canned_job',
  ) => {
    app.patch(`/customer-app/catalogue/${segment}/:id`, async (request) => {
      const principal = principalOf(request)
      requirePermission(principal, module, 'e')
      const parsed = catalogueVisibilityUpdate.safeParse(request.body ?? {})
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        throw badRequest(issue?.message ?? 'Invalid visibility.', issue?.path.join('.'))
      }
      const { id } = request.params as { id: string }
      const table = segment === 'parts' ? parts : cannedJobs
      return withTenant(deps.db, principal, async (tx) => {
        const [before] = await tx
          .select({ id: table.id, customerVisible: table.customerVisible })
          .from(table)
          .where(and(eq(table.id, id), isNull(table.deletedAt)))
          .limit(1)
        if (!before) throw notFound(segment === 'parts' ? 'Part' : 'Canned job')
        const [after] = await tx
          .update(table)
          .set({ customerVisible: parsed.data.customerVisible, updatedBy: principal.userId })
          .where(eq(table.id, before.id))
          .returning({ id: table.id, customerVisible: table.customerVisible })
        if (!after) throw notFound(segment === 'parts' ? 'Part' : 'Canned job')
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity,
          entityId: after.id,
          before: { customerVisible: before.customerVisible },
          after: { customerVisible: after.customerVisible },
          ...metaOf(request),
        })
        return after
      })
    })
  }
  visibility('parts', 'inventory', 'part')
  visibility('canned-jobs', 'estimates', 'canned_job')

  /* ──────────────────────────────────────────────── insurance (NS7 portal) */

  app.get('/customer-app/insurance', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Insurance cover, claims and incidents')
    const customerId = requireLinkedCustomer(principal)
    return withTenant(deps.db, principal, async (tx) => {
      /* `insurance_policies` already narrows under `r_self`
       * (`customer_id = app_customer()`, 0014). Claims and incidents take the
       * same bargain from `0062_ns7_portal_self_scope.sql`: incidents through
       * their own `customer_id`, claims through the policy they sit on. The
       * filters below are defence in depth over that policy, the same way the
       * marketplace restates its visibility predicates — RLS narrows the
       * caller, and this route never trusts it to pick the right customer. */
      const policyRows = await tx
        .select({
          id: insurancePolicies.id,
          policyNumber: insurancePolicies.policyNumber,
          insurer: insurancePolicies.insurer,
          type: insurancePolicies.type,
          holderName: insurancePolicies.holderName,
          vehicleId: insurancePolicies.vehicleId,
          vehicleLabel: insurancePolicies.vehicleLabel,
          coverageHalalas: insurancePolicies.coverageHalalas,
          startDate: insurancePolicies.startDate,
          endDate: insurancePolicies.endDate,
          status: insurancePolicies.status,
        })
        .from(insurancePolicies)
        .where(and(eq(insurancePolicies.customerId, customerId), isNull(insurancePolicies.deletedAt)))
        .orderBy(desc(insurancePolicies.startDate))

      const incidentRows = await tx
        .select({
          id: insuranceIncidents.id,
          incidentNumber: insuranceIncidents.incidentNumber,
          occurredAt: insuranceIncidents.occurredAt,
          location: insuranceIncidents.location,
          city: insuranceIncidents.city,
          description: insuranceIncidents.description,
          incidentType: insuranceIncidents.incidentType,
          faultStatus: insuranceIncidents.faultStatus,
          reportSource: insuranceIncidents.reportSource,
          reportReference: insuranceIncidents.reportReference,
        })
        .from(insuranceIncidents)
        .where(and(eq(insuranceIncidents.customerId, customerId), isNull(insuranceIncidents.deletedAt)))
        .orderBy(desc(insuranceIncidents.occurredAt))

      /* Claims carry no `customerId`. They reach this account only through a
       * stored link: the policy they sit on, or the incident they name. A text
       * match on the denormalised `policyNumber` is not a link the portal can
       * trust, so a claim with neither is not shown here. */
      const policyIds = policyRows.map((row) => row.id)
      const incidentIds = incidentRows.map((row) => row.id)
      const links = [
        policyIds.length > 0 ? inArray(insuranceClaims.policyId, policyIds) : null,
        incidentIds.length > 0 ? inArray(insuranceClaims.incidentId, incidentIds) : null,
      ].filter((clause): clause is NonNullable<typeof clause> => clause !== null)

      const claimRows =
        links.length === 0
          ? []
          : await tx
              .select({
                id: insuranceClaims.id,
                claimNumber: insuranceClaims.claimNumber,
                policyNumber: insuranceClaims.policyNumber,
                vehicleLabel: insuranceClaims.vehicleLabel,
                amountClaimedHalalas: insuranceClaims.amountClaimedHalalas,
                amountApprovedHalalas: insuranceClaims.amountApprovedHalalas,
                status: insuranceClaims.status,
                incidentDate: insuranceClaims.incidentDate,
                description: insuranceClaims.description,
                incidentType: insuranceClaims.incidentType,
                faultStatus: insuranceClaims.faultStatus,
                coverageStatus: insuranceClaims.coverageStatus,
                nextAction: insuranceClaims.nextAction,
                nextUpdateDue: insuranceClaims.nextUpdateDue,
              })
              .from(insuranceClaims)
              .where(and(isNull(insuranceClaims.deletedAt), or(...links)))
              .orderBy(desc(insuranceClaims.incidentDate))

      return {
        policies: policyRows.map((row) => ({
          id: row.id,
          policyNumber: row.policyNumber,
          insurer: row.insurer,
          type: row.type,
          holder: row.holderName,
          vehicleId: row.vehicleId,
          vehicleLabel: row.vehicleLabel,
          coverageHalalas: Number(row.coverageHalalas),
          startDate: row.startDate,
          endDate: row.endDate,
          status: row.status,
        })),
        claims: claimRows.map((row) => ({
          id: row.id,
          claimNumber: row.claimNumber,
          policyNumber: row.policyNumber,
          vehicleLabel: row.vehicleLabel,
          amountClaimedHalalas: Number(row.amountClaimedHalalas),
          amountApprovedHalalas: row.amountApprovedHalalas == null ? null : Number(row.amountApprovedHalalas),
          status: row.status,
          incidentDate: row.incidentDate,
          description: row.description,
          incidentType: row.incidentType,
          faultStatus: row.faultStatus,
          coverageStatus: row.coverageStatus,
          nextAction: row.nextAction,
          nextUpdateDue: row.nextUpdateDue ? new Date(row.nextUpdateDue).toISOString() : null,
        })),
        incidents: incidentRows.map((row) => ({
          id: row.id,
          incidentNumber: row.incidentNumber,
          occurredAt: new Date(row.occurredAt).toISOString(),
          location: row.location,
          city: row.city,
          description: row.description,
          incidentType: row.incidentType,
          faultStatus: row.faultStatus,
          reportSource: row.reportSource,
          reportReference: row.reportReference,
        })),
        /* Filing is a workshop act: the customer role holds no `insurance:c`
         * in the RBAC matrix (F-034), so this surface never offers the control.
         * Recording an incident is separate and is served by POST below. */
        canFileClaim: false,
      }
    })
  })

  /* ────────────────────────────────────────────────────── loans (NS7 portal) */

  /* The borrower's own auto-loan contracts. The `loanContracts` collection is
   * gated on `insurance`, which the customer role does not hold (F-034), so
   * the customer app's Loans screen had no read it was allowed to make.
   * `loan_contracts` narrows under `r_self` (`customer_id = app_customer()`,
   * 0014); the filter below restates it, as the insurance read does. */
  app.get('/customer-app/loans', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Loan contracts')
    const customerId = requireLinkedCustomer(principal)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({
          id: loanContracts.id,
          contractNumber: loanContracts.contractNumber,
          status: loanContracts.status,
          principalHalalas: loanContracts.principalHalalas,
          rateBps: loanContracts.rateBps,
          termMonths: loanContracts.termMonths,
          startDate: loanContracts.startDate,
          monthlyInstalmentHalalas: loanContracts.monthlyInstalmentHalalas,
        })
        .from(loanContracts)
        .where(and(eq(loanContracts.customerId, customerId), isNull(loanContracts.deletedAt)))
        .orderBy(desc(loanContracts.startDate), asc(loanContracts.contractNumber))
      const contracts: CustomerLoanView[] = rows.map((row) => ({
        id: row.id,
        contractNumber: row.contractNumber,
        status: row.status as CustomerLoanView['status'],
        principalHalalas: Number(row.principalHalalas),
        rateBps: row.rateBps,
        termMonths: row.termMonths,
        startDate: String(row.startDate),
        monthlyInstalmentHalalas: Number(row.monthlyInstalmentHalalas),
      }))
      return { contracts }
    })
  })

  /* Record an incident against this customer's own account. The customerId is
   * stamped from the session, never taken from the body — the schema is
   * `.strict()` and has no such field. Fault defaults to `unknown`: the
   * customer reports the event; liability is decided on the staff workspace. */
  app.post('/customer-app/insurance/incidents', async (request, reply) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Insurance incidents')
    const customerId = requireLinkedCustomer(principal)
    const parsed = customerInsuranceIncidentCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid incident.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const [row] = await tx
        .insert(insuranceIncidents)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          incidentNumber: await nextDocumentCode(tx, 'INS-INC', { yearly: false }),
          occurredAt: new Date(input.occurredAt),
          location: input.location ?? null,
          city: input.city ?? null,
          description: input.description,
          incidentType: input.incidentType,
          faultStatus: input.faultStatus,
          reportSource: input.reportSource,
          reportReference: input.reportReference ?? null,
          customerId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance incident')

      /* Same timeline entry the staff route writes; `source` names who filed
       * it. `r_self` on `insurance_case_events` (0063) allows this only for an
       * incident the caller owns. */
      const [event] = await tx
        .insert(insuranceCaseEvents)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          incidentId: id,
          eventType: 'incident_recorded',
          summary: `Incident ${row.incidentNumber} recorded by the customer (${row.incidentType}).`,
          actorRole: principal.role,
          actorLabel: principal.userId,
          source: 'customer',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!event) throw notFound('Insurance case event')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_incident',
        entityId: id,
        after: row,
        ...metaOf(request),
      })

      /* Present the same shape the overview's incident cards read. */
      return {
        id: row.id,
        incidentNumber: row.incidentNumber,
        occurredAt: new Date(row.occurredAt).toISOString(),
        location: row.location,
        city: row.city,
        description: row.description,
        incidentType: row.incidentType,
        faultStatus: row.faultStatus,
        reportSource: row.reportSource,
        reportReference: row.reportReference,
      }
    })

    reply.code(201)
    return created
  })
}
