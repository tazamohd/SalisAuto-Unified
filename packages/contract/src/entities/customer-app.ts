/** The customer app's own records (BLK-013): the customer inbox, the
 *  marketplace catalogue's visibility switches, and the restore-drill ledger the
 *  owner's backup screens read.
 *
 *  Kept in one file because they arrived as one pack; each block says which
 *  screen it serves.
 */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import {
  insuranceFaultStatus,
  insuranceIncidentType,
  insuranceReportSource,
} from './insurance'

/* ─────────────────────────────────────────── customer notifications (inbox) */

/** What a customer notification is about. Deliberately narrower than the staff
 *  feed's categories: a customer is told about their own service, their own
 *  documents and messages the workshop sends them — never stock levels. */
export const customerNotificationCategory = z.enum(['service', 'estimate', 'invoice', 'appointment', 'message'])
export type CustomerNotificationCategory = z.infer<typeof customerNotificationCategory>

/** `POST /customer-app/notifications` — staff file a message into one
 *  customer's inbox. The recipient is named by id and checked to exist in the
 *  caller's own tenant; the row is otherwise the server's. */
export const customerNotificationCreate = z
  .object({
    customerId: ulid,
    category: customerNotificationCategory.default('message'),
    title: nonEmpty.max(200),
    body: nonEmpty.max(2000),
    link: z.string().max(300).optional(),
  })
  .strict()
export type CustomerNotificationCreate = z.infer<typeof customerNotificationCreate>

export interface CustomerNotificationView {
  id: string
  category: CustomerNotificationCategory
  title: string
  body: string
  link: string | null
  read: boolean
  readAt: string | null
  createdAt: string
}

/* ──────────────────────────────────────────────── marketplace visibility */

/** `PATCH /customer-app/catalogue/{parts|canned-jobs}/:id` — the one switch
 *  that decides whether a catalogue item is shown to customers. Defaults to
 *  hidden in the database, so nothing reaches a customer until staff choose. */
export const catalogueVisibilityUpdate = z.object({ customerVisible: z.boolean() }).strict()
export type CatalogueVisibilityUpdate = z.infer<typeof catalogueVisibilityUpdate>

export type MarketplaceItemKind = 'service' | 'package' | 'part'

/** One browsable item. `priceHalalas` is null for a service: the `services`
 *  table is the workshop's list of what it does and carries no price, so none
 *  is shown rather than a zero that reads as "free". `inStock` is null for
 *  anything that is not a part. */
export interface MarketplaceItem {
  id: string
  kind: MarketplaceItemKind
  name: string
  nameAr: string | null
  category: string | null
  description: string | null
  priceHalalas: number | null
  inStock: boolean | null
}

/* ─────────────────────────────────────────────── backup restore drills */

export const drillOutcome = z.enum(['pass', 'fail'])
export type DrillOutcome = z.infer<typeof drillOutcome>

/** `POST /backup/drills` — record the result of a restore drill, step 9 of
 *  `docs/BACKUP_RESTORE.md` §4 ("A drill with no recorded result did not
 *  happen"). The performer is the caller, stamped by the server. */
export const backupDrillCreate = z
  .object({
    drilledAt: z.string().datetime({ offset: true }),
    backupLabel: nonEmpty.max(120),
    restoreTarget: nonEmpty.max(200),
    durationSeconds: z.number().int().min(0).max(7 * 24 * 3600),
    rowsVerified: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    outcome: drillOutcome,
    notes: z.string().max(4000).optional(),
  })
  .strict()
export type BackupDrillCreate = z.infer<typeof backupDrillCreate>

export interface BackupDrillView {
  id: string
  drilledAt: string
  performedBy: string
  performedByName: string | null
  backupLabel: string
  restoreTarget: string
  durationSeconds: number
  rowsVerified: number
  outcome: DrillOutcome
  notes: string | null
  createdAt: string
}

/* ────────────────────────────── insurance incidents (NS7 portal filing) */

/** `POST /customer-app/insurance/incidents` — the customer records what
 *  happened on their own account. No `customerId` field, and `.strict()`: the
 *  server stamps the principal's linked customer, the same way the wallet
 *  stamps the tokeniser's customer. Fault defaults to `unknown` — the
 *  customer reports the event, not an adjudication. Report source defaults to
 *  `manual`. */
export const customerInsuranceIncidentCreate = z
  .object({
    occurredAt: z.string().datetime({ offset: true }),
    location: z.string().max(300).optional(),
    city: z.string().max(120).optional(),
    description: nonEmpty.max(2000),
    incidentType: insuranceIncidentType.default('collision'),
    faultStatus: insuranceFaultStatus.default('unknown'),
    reportSource: insuranceReportSource.default('manual'),
    reportReference: z.string().max(80).optional(),
  })
  .strict()
export type CustomerInsuranceIncidentCreate = z.infer<typeof customerInsuranceIncidentCreate>
