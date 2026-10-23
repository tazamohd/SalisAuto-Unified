/** Customer part warranties and the claims a workshop raises against the
 *  part's supplier or its manufacturer (GL-07, `drizzle/0104`).
 *
 *  **Not the equipment warranty.** `warranty.ts` is cover on the shop's own
 *  tools and fixed assets; this is the cover the shop gives a customer on a
 *  part it fitted to the customer's car — one row per replaced part, tied to
 *  the job card it was fitted on and, once billed, to the invoice line.
 *
 *  A part line is born `pending` and closed once, to `fitted`. When the
 *  garage switches on `PART_WARRANTY_PHOTOS_FLAG`, the close is refused until
 *  the line carries a photo of the new part before fitting and one of the old
 *  part that came off (`missingPartPhotos`). Both photos are `workshop_photos`
 *  rows on the job card, so they stay in the vehicle's history with it.
 *
 *  Every write is a bespoke route (`server/src/routes/part-warranties.ts`):
 *  the job card, vehicle and customer are taken from the job card in the URL,
 *  never from a body, and the generic collection router serves reads only.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** The `feature_flags.feature_key` that makes the photos mandatory. No row
 *  means *not configured*, which keeps the behaviour a garage had before the
 *  flag existed: photos are optional. */
export const PART_WARRANTY_PHOTOS_FLAG = 'partWarrantyPhotosRequired'

/** A calendar date that actually exists — `2026-02-30` is refused here
 *  rather than reaching PostgreSQL as a 500. */
export const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'not a calendar date')

export const partWarrantyStatus = z.enum(['pending', 'fitted'])
export type PartWarrantyStatus = z.infer<typeof partWarrantyStatus>

/** The two photos a part line can carry. `new` — the replacement before it
 *  goes on; `old` — the part that came off. Stored as `workshop_photos.purpose`
 *  `part_new` / `part_old`. */
export const partPhotoKind = z.enum(['new', 'old'])
export type PartPhotoKind = z.infer<typeof partPhotoKind>

export const PART_PHOTO_PURPOSE: Readonly<Record<PartPhotoKind, 'part_new' | 'part_old'>> = {
  new: 'part_new',
  old: 'part_old',
}

/** `POST /job-cards/:id/part-warranties`. The job card is the URL's; the
 *  vehicle, its label and the customer are copied from it server-side. */
export const partWarrantyCreate = z
  .object({
    /** As printed on the invoice. Defaults to the linked invoice line's SKU. */
    partNumber: z.string().trim().min(1).max(64).optional(),
    /** Defaults to the linked invoice line's description. */
    partName: z.string().trim().min(1).max(300).optional(),
    invoiceLineId: ulid.optional(),
    partId: ulid.optional(),
    supplierId: ulid.optional(),
    serialNumber: z.string().trim().min(1).max(80).optional(),
    manufactureDate: calendarDate.optional(),
    warrantyStart: calendarDate,
    warrantyEnd: calendarDate,
    /** The optional service (labour) warranty on the fitting work. */
    labourWarrantyEnd: calendarDate.optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.warrantyEnd < value.warrantyStart) {
      ctx.addIssue({ code: 'custom', path: ['warrantyEnd'], message: 'The warranty cannot end before it starts.' })
    }
    if (value.labourWarrantyEnd !== undefined && value.labourWarrantyEnd < value.warrantyStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['labourWarrantyEnd'],
        message: 'The labour warranty cannot end before the warranty starts.',
      })
    }
    if (value.manufactureDate !== undefined && value.manufactureDate > value.warrantyStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['manufactureDate'],
        message: 'A part cannot be manufactured after its warranty starts.',
      })
    }
    if (value.invoiceLineId === undefined && (value.partNumber === undefined || value.partName === undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['partNumber'],
        message: 'Name the part number and part, or link the invoice line they were billed on.',
      })
    }
  })
export type PartWarrantyCreate = z.infer<typeof partWarrantyCreate>

/** No generic create or update: see the file header. */
export const partWarrantyUpdate = z.never()

/** Whether a line may be closed, given the photos it carries. Pure, so the
 *  screen can show the same answer the server will give. */
export function missingPartPhotos(
  photosRequired: boolean,
  counts: Readonly<Record<PartPhotoKind, number>>,
): PartPhotoKind[] {
  if (!photosRequired) return []
  return partPhotoKind.options.filter((kind) => (counts[kind] ?? 0) < 1)
}

/** Where a warranty stands on `today` (the caller's calendar date). The end
 *  date is inclusive; `expiring` is the last `soonDays` days of cover. */
export type PartWarrantyCover = 'active' | 'expiring' | 'expired' | 'not_started'
export function partWarrantyCover(
  start: string,
  end: string,
  today: string,
  soonDays = 30,
): PartWarrantyCover {
  if (today < start) return 'not_started'
  if (today > end) return 'expired'
  const endMs = Date.parse(`${end}T00:00:00Z`)
  const todayMs = Date.parse(`${today}T00:00:00Z`)
  const daysLeft = Math.round((endMs - todayMs) / 86_400_000)
  return daysLeft <= soonDays ? 'expiring' : 'active'
}

export const partWarrantySettings = z.object({ photosRequired: z.boolean() }).strict()
export type PartWarrantySettings = z.infer<typeof partWarrantySettings>

export const partWarrantyRow = appRow({
  jobCardId: ulid,
  jobCardCode: z.string(),
  vehicleId: ulid.nullable(),
  vehicleLabel: z.string(),
  customerId: ulid.nullable(),
  invoiceLineId: ulid.nullable(),
  partId: ulid.nullable(),
  supplierId: ulid.nullable(),
  partNumber: z.string(),
  partName: z.string(),
  serialNumber: z.string().nullable(),
  manufactureDate: z.string().nullable(),
  warrantyStart: z.string(),
  warrantyEnd: z.string(),
  labourWarrantyEnd: z.string().nullable(),
  status: partWarrantyStatus,
  fittedAt: z.string().nullable(),
  fittedBy: ulid.nullable(),
  notes: z.string().nullable(),
})
export type PartWarrantyRow = z.infer<typeof partWarrantyRow>

/* ------------------------------------------------------------------ claims */

export const partWarrantyClaimStatus = z.enum(['draft', 'submitted', 'accepted', 'rejected', 'settled', 'cancelled'])
export type PartWarrantyClaimStatus = z.infer<typeof partWarrantyClaimStatus>

/** The claim lifecycle (`checkTransition('partWarrantyClaim', …)`).
 *
 *  A draft is sent to the supplier or the OEM, or abandoned. A submitted claim
 *  is decided by them — or withdrawn by us. An accepted claim is settled once
 *  the replacement, credit or refund arrives. `rejected`, `settled` and
 *  `cancelled` are final: a rejected claim that is argued again is a new claim
 *  with its own number. */
export const PART_WARRANTY_CLAIM_TRANSITIONS: Readonly<
  Record<PartWarrantyClaimStatus, readonly PartWarrantyClaimStatus[]>
> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['accepted', 'rejected', 'cancelled'],
  accepted: ['settled'],
  rejected: [],
  settled: [],
  cancelled: [],
}

export const partWarrantyClaimAgainst = z.enum(['supplier', 'oem'])
export type PartWarrantyClaimAgainst = z.infer<typeof partWarrantyClaimAgainst>

export const partWarrantySettlementKind = z.enum(['replacement', 'credit', 'refund'])
export type PartWarrantySettlementKind = z.infer<typeof partWarrantySettlementKind>

/** `POST /part-warranties/:id/claims`. */
export const partWarrantyClaimCreate = z
  .object({
    claimAgainst: partWarrantyClaimAgainst,
    /** Required against a supplier. Defaults to the part line's supplier. */
    supplierId: ulid.optional(),
    /** Required against an OEM. */
    oemName: z.string().trim().min(1).max(200).optional(),
    reason: nonEmpty.max(4000),
    claimedHalalas: halalas.optional(),
    externalReference: z.string().trim().min(1).max(80).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.claimAgainst === 'oem' && value.oemName === undefined) {
      ctx.addIssue({ code: 'custom', path: ['oemName'], message: 'Name the manufacturer the claim is against.' })
    }
  })
export type PartWarrantyClaimCreate = z.infer<typeof partWarrantyClaimCreate>

/** `POST /part-warranty-claims/:id/transition`. */
export const partWarrantyClaimTransition = z
  .object({
    to: partWarrantyClaimStatus,
    notes: z.string().trim().max(2000).optional(),
    externalReference: z.string().trim().min(1).max(80).optional(),
    /** Settling only. */
    settlementKind: partWarrantySettlementKind.optional(),
    recoveredHalalas: halalas.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.to === 'settled' && value.settlementKind === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['settlementKind'],
        message: 'Say whether the claim was settled by a replacement, a credit or a refund.',
      })
    }
    if (value.to !== 'settled' && (value.settlementKind !== undefined || value.recoveredHalalas !== undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['settlementKind'],
        message: 'A settlement is recorded only when the claim is settled.',
      })
    }
  })
export type PartWarrantyClaimTransition = z.infer<typeof partWarrantyClaimTransition>

export const partWarrantyClaimUpdate = z.never()

export const partWarrantyClaimRow = appRow({
  claimNumber: z.string(),
  partWarrantyId: ulid,
  claimAgainst: partWarrantyClaimAgainst,
  supplierId: ulid.nullable(),
  oemName: z.string().nullable(),
  reason: z.string(),
  status: partWarrantyClaimStatus,
  claimedHalalas: z.number().int(),
  recoveredHalalas: z.number().int().nullable(),
  settlementKind: partWarrantySettlementKind.nullable(),
  externalReference: z.string().nullable(),
  decisionNotes: z.string().nullable(),
  submittedAt: z.string().nullable(),
  decidedAt: z.string().nullable(),
  settledAt: z.string().nullable(),
})
export type PartWarrantyClaimRow = z.infer<typeof partWarrantyClaimRow>
