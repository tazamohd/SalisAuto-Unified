/** Equipment warranties (BLK-004) — cover on the shop's own tools and fixed
 *  assets (a lift, a scanner, a paint booth), never a customer's vehicle.
 *
 *  A flat, tenant-owned directory, writable through the generic collection
 *  router — the same shape `supplierCreate`/`supplierRow` gives `suppliers`:
 *  the server assigns `WRN-0001` when a number is not supplied, and there is
 *  no line-item or money computation behind it that would need a bespoke
 *  router. The one lifecycle move a warranty makes — `active` to `claimed` —
 *  is an ordinary field write; `claimedAt` is never accepted as input, only
 *  derived server-side from the transition (`server/src/writers.ts`), so a
 *  claim date always reflects when the status actually changed.
 */
import { z } from 'zod'
import { isoDate, nonEmpty } from '../primitives'
import { appRow } from './common'

export const warrantyCoverage = z.enum(['full', 'limited', 'extended'])
export type WarrantyCoverage = z.infer<typeof warrantyCoverage>

export const warrantyStatus = z.enum(['active', 'claimed', 'expired'])
export type WarrantyStatus = z.infer<typeof warrantyStatus>

/** The warranty lifecycle (enforced by `checkTransition('warranty', …)`).
 *
 *  An active warranty is claimed against or lapses. A claim may be withdrawn,
 *  which returns the warranty to active (and clears `claimedAt`). `expired` is
 *  final: cover that has run out is not reinstated by an edit. */
export const WARRANTY_STATUS_TRANSITIONS: Readonly<Record<WarrantyStatus, readonly WarrantyStatus[]>> = {
  active: ['claimed', 'expired'],
  claimed: ['active', 'expired'],
  expired: [],
}

/** `status`/`claimNotes` are accepted on create as well as update — a
 *  backdated entry for equipment already out of warranty is a legitimate
 *  row, not a two-step create-then-claim — so the same schema covers both
 *  and a screen's form does not need two shapes for one record. */
export const warrantyCreate = z.object({
  warrantyNumber: z.string().max(32).optional(),
  itemName: nonEmpty.max(200),
  provider: nonEmpty.max(200),
  coverage: warrantyCoverage.optional(),
  startDate: isoDate,
  endDate: isoDate,
  status: warrantyStatus.optional(),
  claimNotes: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
})
export type WarrantyCreate = z.infer<typeof warrantyCreate>

export const warrantyUpdate = warrantyCreate.partial().omit({ warrantyNumber: true })
export type WarrantyUpdate = z.infer<typeof warrantyUpdate>

export const warrantyRow = appRow({
  /** `WRN-0001` — the human warranty number the design shows. */
  id: z.string(),
  warrantyNumber: z.string(),
  itemName: z.string(),
  provider: z.string(),
  coverage: warrantyCoverage,
  start: z.string(),
  end: z.string(),
  status: warrantyStatus,
  /** Null until the warranty is claimed. */
  claimedAt: z.string().nullable(),
  claimNotes: z.string().nullable(),
  notes: z.string().nullable(),
})
export type WarrantyRow = z.infer<typeof warrantyRow>

/* ------------------------------------------------------------- the summary */

/** How many days out a warranty is shown as "expiring soon" (F-169). The
 *  server and the screen derive the same window from this one constant. */
export const WARRANTY_EXPIRING_WINDOW_DAYS = 90

const warrantyCount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)

/** Whole-scope status totals, derived server-side from the stored status and
 *  the coverage end date against the server's own calendar day. `active` is
 *  cover that has not ended; `expiring` is the active subset inside the
 *  90-day window (so it is at most `active`); `claimed` counts regardless of
 *  date, because a filed claim stays on record after the cover lapses. */
export const warrantySummary = z
  .object({
    total: warrantyCount,
    active: warrantyCount,
    expiring: warrantyCount,
    claimed: warrantyCount,
    expired: warrantyCount,
    windowDays: z.literal(WARRANTY_EXPIRING_WINDOW_DAYS),
    /** The calendar day the verdicts were computed for. */
    asOf: isoDate,
  })
  .strict()
export type WarrantySummary = z.infer<typeof warrantySummary>
