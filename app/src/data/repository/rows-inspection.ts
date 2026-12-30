import type { ArrivalCondition } from '@contract'
import type { EntityMeta } from './types'

/* One slice of `../repository.ts`, the module every importer uses. Row shapes
 * for the workshop's evidence: what an inspection found, what the customer
 * signed at delivery, and the one-time pass that lets a vehicle leave.
 *
 * These live beside `rows.ts` rather than in it because that file had grown
 * past the 1,000-line ratchet (`scripts/check-ux-ratchet.mjs`). They are
 * re-exported from `rows.ts`, so every importer keeps the path it had. */

/** One overlay drawn on a piece of DVHC evidence, in the media's own 0–1
 *  fractional coordinates. Mirrors `packages/contract/src/entities/inspection.ts`'s
 *  `inspectionAnnotation`. */
export interface InspectionAnnotation {
  type: 'arrow' | 'box' | 'text'
  x: number
  y: number
  x2?: number
  y2?: number
  text?: string
  color: 'blue' | 'orange'
}

/** A DVHC inspection finding, as `GET /inspection-findings` presents it
 *  (Sprint 2, P0). No design fixture — the capability is new — so the shape is
 *  declared here rather than inferred, like `DeclinedJobRow`. Read-only
 *  through the collection except for `PATCH` (severity, notes, the estimate
 *  line link); creation is only ever `POST /job-cards/:id/inspection-findings`
 *  (`screens/workshop/inspection-api.ts`), never this collection's `POST`. */
export interface InspectionFindingRow extends EntityMeta {
  jobCardId: string
  category: string
  categoryAr: string | null
  item: string
  itemAr: string | null
  /** `na`: the point does not apply to this vehicle. Not a verdict on it, so
   *  it is in no count, on no estimate and never shown to the customer. */
  severity: 'ok' | 'monitor' | 'attention' | 'urgent' | 'unsafe' | 'na'
  /** Shop-only. Server-redacted to `null` for a customer-scoped principal —
   *  see `server/src/registry.ts`'s `REDACTIONS` — so this can genuinely be
   *  `null` here even on a row the caller may otherwise fully read. */
  internalNote: string | null
  customerNote: string | null
  estimateLineId: string | null
  recordedBy: string | null
  /** GL-06 review flow — mirrors `inspectionFindingReviewStatus` in
   *  `packages/contract/src/entities/inspection.ts`. Moved only by the action
   *  routes in `screens/workshop/inspection-api.ts`, never by `PATCH`. */
  reviewStatus: InspectionFindingReviewStatus
  checkRequestedBy: string | null
  checkRequestedAt: string | null
  /** Shop-only, like `internalNote`: redacted to `null` for a customer. */
  checkRequestNote: string | null
  supervisorDecidedBy: string | null
  supervisorDecidedAt: string | null
  /** Shop-only, like `internalNote`: redacted to `null` for a customer. */
  supervisorNote: string | null
  advisorReleasedBy: string | null
  advisorReleasedAt: string | null
  customerPriceHalalas: number | null
  customerDecidedBy: string | null
  customerDecidedAt: string | null
  customerDecisionSource: 'approval_link' | 'portal' | 'staff' | null
  /** FIX-008 · what was measured at this point. Empty, or absent from an
   *  older server, means "not measured". Mirrors `inspectionMeasurements`. */
  measurements?: InspectionMeasurement[]
}

/** One measured reading: the key fixes the unit, the value is an integer
 *  count of hundredths of it (2.5 mm is 250). Mirrors `inspectionMeasurement`
 *  in `packages/contract/src/entities/inspection.ts`. */
export interface InspectionMeasurement {
  key: 'pad_thickness' | 'tread_depth' | 'battery_voltage' | 'battery_charge'
  hundredths: number
}

export type InspectionFindingReviewStatus =
  | 'recorded'
  | 'check_requested'
  | 'supervisor_approved'
  | 'supervisor_declined'
  | 'advisor_released'
  | 'customer_approved'
  | 'customer_declined'

/** The photo/video evidence attached to a finding, as `GET /inspection-media`
 *  presents it. `url` is the only way to reach the bytes — never a storage
 *  path — and works the same way whether the row came from this collection or
 *  from a health-check report. Read-only except for `PATCH` (`annotations`);
 *  creation is only ever the multipart `POST /inspection-findings/:id/media`. */
export interface InspectionMediaRow extends EntityMeta {
  findingId: string
  jobCardId: string
  kind: 'photo' | 'video'
  stage: 'before' | 'after'
  mimeType: string
  sizeBytes: number
  annotations: InspectionAnnotation[]
  uploadedBy: string | null
  url: string
}

/** The six handover checks `WorkshopDelivery.tsx` walks, and the four only an
 *  older sign-off carries. Mirrors
 *  `packages/contract/src/entities/deliverySignoff.ts`'s
 *  `deliverySignoffChecklist`. */
export interface DeliverySignoffChecklist {
  customerNotified: boolean
  workExplained: boolean
  oldPartsReturned: boolean
  belongingsReturned: boolean
  finalWalkAround: boolean
  keysReturned: boolean
  documentsReady?: boolean
  invoiceAttached?: boolean
  cleaned?: boolean
  qualityCheck?: boolean
}

/** The customer's signature on arrival, as `GET /arrival-signoffs` presents it
 *  (0199). Read-only: it is written with the check-in it belongs to. The
 *  contract's `arrivalSignoffRow` is the shape. */
export interface ArrivalSignoffRow extends EntityMeta {
  jobCardId: string
  signedByName: string
  /** Null once the customer's personal data has been erased. */
  svgPath: string | null
  agreedAt: string
  condition: ArrivalCondition
}

/** Customer sign-off at delivery, as `GET /delivery-signoffs` presents it
 *  (Sprint 2, P0). No design fixture — the capability is new — so the shape
 *  is declared here rather than inferred, like `InspectionFindingRow`.
 *  Read-only through the collection except for `PATCH` (checklist,
 *  odometer); creation is only ever the multipart
 *  `POST /job-cards/:id/delivery-signoff` (`screens/workshop/delivery-api.ts`),
 *  never this collection's `POST`. */
export interface DeliverySignoffRow extends EntityMeta {
  jobCardId: string
  signedByName: string
  agreedAt: string
  checklist: DeliverySignoffChecklist
  odometerOut: number | null
  mimeType: string
  sizeBytes: number
  /** `GET /delivery-signoffs/:id/signature` — the only way to reach the
   *  signature image's bytes, never a storage path. Null once the signature is
   *  erased with the customer's personal data. */
  url: string | null
}

/** A gate pass — the one-time permission for a vehicle to leave the yard
 *  (MM-09), as `GET /gate-passes` presents it. No design fixture — the
 *  capability is new — so the shape is declared here rather than inferred,
 *  like `DeliverySignoffRow`.
 *
 * Read-only through the collection: a pass is born from
 * `POST /job-cards/:id/gate-pass` and spent by `POST /gate-passes/scan`
 * (`screens/workshop/gate-pass-api.ts`), and there is no `PATCH` in between —
 * which is what makes the pass single-use. */
export interface GatePassRow extends EntityMeta {
  jobCardId: string
  /** The code the customer shows and the guard scans. */
  code: string
  /** `issued` — printed, not yet spent. `used` — the vehicle has left. */
  status: 'issued' | 'used'
  /** When the pass stops being spendable. */
  expiresAt: string
  vehicleLabel: string | null
  customerName: string | null
  jobCardCode: string | null
  /** When the vehicle left the yard — null until the pass is spent. */
  usedAt: string | null
}
