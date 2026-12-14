/** Messaging's rules (H.5 W, X): recording a provider's delivery report,
 *  counting a campaign's deliveries by state, and the facts and audit row of
 *  an emailed payment receipt.
 *
 *  Queries live in `messaging.repository.ts`. Who may call what is checked in
 *  the route, and so is everything that talks to the outside: the webhook
 *  signature, the ledger's `applyReport` and the email send, none of which may
 *  sit inside a database transaction. The "why" is written at the top of
 *  `routes/messaging.ts`.
 */
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import type { parseDeliveryReport } from '../../integrations/messaging'
import * as repo from './messaging.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type ParsedDeliveryReport = NonNullable<ReturnType<typeof parseDeliveryReport>>

/** Records a delivery report the ledger has already applied (or not). Returns
 *  whether this provider event had been recorded before. */
export async function recordDeliveryReport(
  db: Database,
  report: ParsedDeliveryReport,
  applied: boolean,
): Promise<{ duplicate: boolean }> {
  const inserted = await repo.insertDeliveryWebhookEvent(db, {
    provider: 'unifonic',
    eventId: `${report.providerMessageId}:${report.raw}`,
    eventType: `delivery_${report.status}`,
    outcome: applied ? 'processed' : 'ignored',
  })
  return { duplicate: inserted.length === 0 }
}

/** The campaign, resolved under the caller's RLS; a 404 when it is not theirs
 *  or not live. */
export async function loadCampaignRef(tx: Tx, id: string): Promise<{ id: string }> {
  const row = await repo.findLiveCampaign(tx, id)
  if (!row) throw notFound('Campaign')
  return row
}

/** What the provider reported for a campaign's messages: counts by state,
 *  never the numbers. */
export async function countCampaignDeliveries(db: Database, campaignId: string) {
  /* `message_deliveries` is not tenant-owned (a sign-in code has no
   * tenant). The isolation is the campaign: it was resolved under RLS just
   * above, and `campaign_id` is only ever written by that campaign's own
   * tenant-scoped dispatch. */
  const rows = await repo.deliveryCountsByStatus(db, campaignId)
  const counts = { queued: 0, sent: 0, delivered: 0, failed: 0 } as Record<string, number>
  for (const row of rows) counts[row.status] = row.count
  return { campaignId, counts, total: rows.reduce((sum, r) => sum + r.count, 0) }
}

/** The receipt (by ULID or code), its invoice, the invoice customer's email
 *  on record and the organization's names — what the receipt email needs. */
export async function receiptEmailFacts(tx: Tx, principal: Principal, ref: string) {
  const receipt = await repo.findReceiptByRef(tx, ref)
  if (!receipt) throw notFound('Receipt')
  const invoice = receipt.invoiceCode ? await repo.findInvoiceByCode(tx, receipt.invoiceCode) : undefined
  const customer = invoice?.customerId ? await repo.findCustomerEmail(tx, invoice.customerId) : undefined
  const org = await repo.findOrgNames(tx, principal.orgId)
  return { receipt, invoice, customerEmail: customer?.email ?? null, org }
}

/** Audits a receipt email that was sent. The address is masked to its first
 *  character and domain. */
export async function auditReceiptEmailed(
  tx: Tx,
  principal: Principal,
  receiptId: string,
  sent: { locale: string; mock: boolean; to: string },
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'receipt',
    entityId: receiptId,
    after: { command: 'email', locale: sent.locale, mock: sent.mock, to: sent.to.replace(/^(.).*@/, '$1***@') },
    ...meta,
  })
}
