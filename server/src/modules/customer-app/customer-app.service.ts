/** The customer app's rules (BLK-013, NS7 portal): saved payment methods,
 *  the customer inbox, the marketplace catalogue, and the customer's own
 *  insurance cover, claims, incidents and loans.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `customer-app.repository.ts`. Who may call what — the portal grant, the
 *  `self` scope, `crm:c` for filing — is checked in the route before any of
 *  this runs; the "why" is written at the top of `routes/customer-app.ts`.
 *
 *  Talking to the payment tokeniser is not done here: it is an outside call
 *  and must not sit inside a database transaction. The route makes it, then
 *  hands the result to `checkTokeniserResult` and `savePaymentMethod`.
 */
import { ulid } from 'ulid'
import {
  containsPanLikeDigits,
  type CustomerInsuranceIncidentCreate,
  type CustomerLoanView,
  type CustomerNotificationCreate,
  type CustomerNotificationView,
  type MarketplaceItem,
  type PaymentMethodView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound } from '../../http/errors'
import type { TokeniseResult } from '../../integrations/payments'
import { fileCustomerNotification } from '../../notifications/customer-inbox'
import * as repo from './customer-app.repository'
import type { CatalogueTable, InboxRow, TokenRow } from './customer-app.repository'

export type { CatalogueTable, InboxRow, TokenRow } from './customer-app.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** How many inbox entries one read returns; the counts cover the whole inbox. */
const INBOX_PAGE = 200

const LAST4 = /^[0-9]{4}$/

/* ─────────────────────────────────────────────────────────── presenters */

/** The token as the customer's own app sees it. `tokenRef` is never served —
 *  the device has no use for it — and never copied into the audit log. */
export function presentToken(row: TokenRow): PaymentMethodView {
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

export function presentNotification(row: InboxRow): CustomerNotificationView {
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

/* ───────────────────────────────────────────────────────────── wallet */

export async function activePaymentMethods(tx: Tx): Promise<PaymentMethodView[]> {
  return (await repo.listActiveTokens(tx)).map(presentToken)
}

/** The tokeniser is trusted to hold the card, not to be right about what it
 *  sends back. Anything that looks like a card number, or a "last four" that
 *  is not four digits, is refused rather than stored. */
export function checkTokeniserResult(result: TokeniseResult): void {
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
}

/** Saves a tokenised card. Idempotent: the same provider reference for the
 *  same customer is one saved method, not two. */
export async function savePaymentMethod(
  tx: Tx,
  principal: Principal,
  customerId: string,
  result: TokeniseResult,
  label: string | null,
  meta: AuditMeta = {},
): Promise<{ row: TokenRow; created: boolean }> {
  const existing = await repo.findActiveTokenByRef(tx, result.provider, result.tokenRef)
  if (existing) return { row: existing, created: false }

  const row = await repo.insertToken(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    customerId,
    provider: result.provider,
    tokenRef: result.tokenRef,
    brand: result.brand,
    last4: result.last4,
    label,
    status: 'active',
    mock: result.mock,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Payment method')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'payment_token',
    entityId: row.id,
    /* The presented view — no token reference in the audit log, which staff read. */
    after: presentToken(row),
    ...meta,
  })
  return { row, created: true }
}

/** Another customer's token and an absent one read the same: 404. */
export async function activePaymentMethod(tx: Tx, id: string): Promise<TokenRow> {
  const row = await repo.findActiveToken(tx, id)
  if (!row) throw notFound('Payment method')
  return row
}

export async function removePaymentMethod(
  tx: Tx,
  principal: Principal,
  found: TokenRow,
  providerDetached: boolean,
  meta: AuditMeta = {},
): Promise<PaymentMethodView & { providerDetached: boolean }> {
  const row = await repo.markTokenRemoved(tx, found.id, principal.userId)
  if (!row) throw notFound('Payment method')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'payment_token',
    entityId: row.id,
    before: presentToken(found),
    after: { ...presentToken(row), providerDetached },
    ...meta,
  })
  return { ...presentToken(row), providerDetached }
}

/* ────────────────────────────────────────────────────────────── inbox */

export async function inbox(tx: Tx) {
  const rows = await repo.listInbox(tx, INBOX_PAGE)
  const counts = await repo.inboxCounts(tx)
  return {
    notifications: rows.map(presentNotification),
    total: counts.total,
    unread: counts.unread,
    /* Nothing sends a push; the in-app inbox is the only delivery. */
    pushDelivery: false,
  }
}

/** Marking an already-read notification read again is a no-op, not a second
 *  timestamp: the first read is when it was read. */
export async function markRead(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<CustomerNotificationView> {
  const before = await repo.findNotification(tx, id)
  if (!before) throw notFound('Notification')
  if (before.readAt) return presentNotification(before)
  const after = await repo.markNotificationRead(tx, before.id, principal.userId)
  if (!after) throw notFound('Notification')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'customer_notification',
    entityId: after.id,
    before: { readAt: null },
    after: { readAt: after.readAt },
    ...meta,
  })
  return presentNotification(after)
}

export async function markAllRead(tx: Tx, principal: Principal, meta: AuditMeta = {}): Promise<{ updated: number }> {
  const updated = await repo.markAllNotificationsRead(tx, principal.userId)
  if (updated.length > 0) {
    await writeAudit(tx, {
      actor: principal,
      action: 'bulk_update',
      entity: 'customer_notification',
      entityId: null,
      after: { markedRead: updated.length, ids: updated.map((row) => row.id) },
      ...meta,
    })
  }
  return { updated: updated.length }
}

/** Files a notification into a customer's inbox. The recipient must be a
 *  customer this caller can see — another tenant's customer, or one outside
 *  a branch-scoped caller's branch, reads as absent. The route announces the
 *  filed row after commit. */
export async function fileNotification(
  tx: Tx,
  principal: Principal,
  input: CustomerNotificationCreate,
  meta: AuditMeta = {},
): Promise<InboxRow> {
  const recipient = await repo.findVisibleCustomer(tx, input.customerId)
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
    ...meta,
  })
  return filed
}

/* ──────────────────────────────────────────────────────── marketplace */

/** What a customer would see. The visibility predicates are restated in SQL
 *  as well as in `r_self`, so staff previewing the list see what a customer
 *  would, not the whole catalogue. */
export async function marketplace(tx: Tx): Promise<{ items: MarketplaceItem[]; checkout: false }> {
  const serviceRows = await repo.listServices(tx)
  const packageRows = await repo.listVisiblePackages(tx)
  const partRows = await repo.listVisibleParts(tx)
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
  /* Browsing is real; buying is not built. Booking a service goes through the
   * existing appointment flow, and nothing here takes an order or a payment. */
  return { items, checkout: false }
}

export async function setCatalogueVisibility(
  tx: Tx,
  principal: Principal,
  segment: CatalogueTable,
  id: string,
  customerVisible: boolean,
  meta: AuditMeta = {},
): Promise<{ id: string; customerVisible: boolean }> {
  const what = segment === 'parts' ? 'Part' : 'Canned job'
  const before = await repo.findCatalogueVisibility(tx, segment, id)
  if (!before) throw notFound(what)
  const after = await repo.setCatalogueVisibility(tx, segment, before.id, customerVisible, principal.userId)
  if (!after) throw notFound(what)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: segment === 'parts' ? 'part' : 'canned_job',
    entityId: after.id,
    before: { customerVisible: before.customerVisible },
    after: { customerVisible: after.customerVisible },
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────────── insurance & loans */

type IncidentCard = {
  id: string
  incidentNumber: string
  occurredAt: string
  location: string | null
  city: string | null
  description: string
  incidentType: string
  faultStatus: string
  reportSource: string
  reportReference: string | null
}

function incidentCard(row: Omit<IncidentCard, 'occurredAt'> & { occurredAt: Date | string }): IncidentCard {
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
}

/** The customer's policies, incidents and the claims linked to either.
 *  `insurance_policies` narrows under `r_self` (0014); claims and incidents
 *  under `0062_ns7_portal_self_scope.sql`. The customer filter is restated
 *  here as defence in depth. A text match on a claim's denormalised
 *  `policyNumber` is not a link the portal can trust, so a claim with no
 *  stored link is not shown. */
export async function customerInsurance(tx: Tx, customerId: string) {
  const policyRows = await repo.listCustomerPolicies(tx, customerId)
  const incidentRows = await repo.listCustomerIncidents(tx, customerId)
  const claimRows = await repo.listLinkedClaims(
    tx,
    policyRows.map((row) => row.id),
    incidentRows.map((row) => row.id),
  )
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
    incidents: incidentRows.map(incidentCard),
    /* Filing is a workshop act: the customer role holds no `insurance:c` in
     * the RBAC matrix (F-034), so this surface never offers the control.
     * Recording an incident is separate (`recordCustomerIncident`). */
    canFileClaim: false,
  }
}

/** The borrower's own auto-loan contracts. `loan_contracts` narrows under
 *  `r_self` (0014); the customer filter is restated, as for insurance. */
export async function customerLoans(tx: Tx, customerId: string): Promise<{ contracts: CustomerLoanView[] }> {
  const rows = await repo.listCustomerLoans(tx, customerId)
  return {
    contracts: rows.map((row) => ({
      id: row.id,
      contractNumber: row.contractNumber,
      status: row.status as CustomerLoanView['status'],
      principalHalalas: Number(row.principalHalalas),
      rateBps: row.rateBps,
      termMonths: row.termMonths,
      startDate: String(row.startDate),
      monthlyInstalmentHalalas: Number(row.monthlyInstalmentHalalas),
    })),
  }
}

/** Records an incident against the customer's own account. The customer id
 *  comes from the session, never the body. The org's `INS-INC` number is
 *  allocated here, and the same `incident_recorded` timeline entry the staff
 *  route writes is added with `source: 'customer'` — `r_self` on
 *  `insurance_case_events` (0063) allows it only for an incident the caller
 *  owns. Fault defaults to `unknown`; liability is decided by staff. */
export async function recordCustomerIncident(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: CustomerInsuranceIncidentCreate,
  meta: AuditMeta = {},
): Promise<IncidentCard> {
  const id = ulid()
  const row = await repo.insertIncident(tx, {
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
  if (!row) throw notFound('Insurance incident')

  const event = await repo.insertCaseEvent(tx, {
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
  if (!event) throw notFound('Insurance case event')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_incident',
    entityId: id,
    after: row,
    ...meta,
  })
  /* The same shape the overview's incident cards read. */
  return incidentCard(row)
}
