/** Saved customer segments (V5-SEG): a named, structured filter over the
 *  organization's own customers, evaluated against real data.
 *
 *  **A segment is criteria, not a typed-in number.** The earlier `segments`
 *  rows carried a free-text rule and a member count somebody typed; nothing
 *  computed either. A segment now stores `criteria` — a strict object of the
 *  filters below, AND-combined — and its members are whoever matches *now*.
 *  The stored `memberCount` is a snapshot with the time it was counted
 *  (`countedAt`), never presented as live; the members and audience endpoints
 *  always evaluate afresh.
 *
 *  **Criteria are data, never SQL.** The server turns each field into a
 *  parameterised predicate. The schema is `.strict()`, so a key that is not
 *  listed here is refused rather than ignored, and `servicedKeyword` text is
 *  matched literally (the server escapes `%` and `_`).
 *
 *  **Marketing needs consent, and the audience says so.** A customer is in a
 *  segment's *audience* for a channel only if their newest marketing-consent
 *  record for that channel is a grant and they have not switched marketing off
 *  on it (`CONSENT_EVENT`, `customer-notification-preferences.ts`). Membership
 *  (who matches the filters) and audience (who may be marketed to) are
 *  different questions with different answers, and both are reported.
 */
import { z } from 'zod'
import { halalas, nonEmpty, version as versionNumber } from '../primitives'
import { customerType } from './customer'
import { customerNotificationChannel } from './customer-notification-preferences'

export const SEGMENT_NAME_MAX = 120
/** The longest keyword and look-back a criterion may carry. */
export const SEGMENT_KEYWORD_MAX = 60
export const SEGMENT_MAX_DAYS = 3650
export const SEGMENT_MAX_MONTHS = 120

const days = z.number().int().min(1).max(SEGMENT_MAX_DAYS)

export const segmentCriteria = z
  .object({
    /** `individual` or `fleet`. */
    customerType: customerType.optional(),
    /** Last visit was more than this many days ago. A customer who has never
     *  visited has no last visit and is not matched: "lapsed" means they were
     *  once active. */
    noVisitForDays: days.optional(),
    /** Lifetime spend, in halalas, at least / at most. */
    minTotalSpentHalalas: halalas.optional(),
    maxTotalSpentHalalas: halalas.optional(),
    /** At least this many vehicles on record. */
    minVehicleCount: z.number().int().min(1).max(10_000).optional(),
    /** Was invoiced for a line whose description contains this text (Arabic or
     *  English), optionally only within the last N months. Literal match. */
    servicedKeyword: z
      .object({
        text: nonEmpty.max(SEGMENT_KEYWORD_MAX),
        withinMonths: z.number().int().min(1).max(SEGMENT_MAX_MONTHS).optional(),
      })
      .strict()
      .optional(),
    /** Narrows the *members* to those who can be marketed to on this channel
     *  (consent granted, not switched off). Without it a segment is everyone
     *  who matches, and consent is applied only when an audience is asked for. */
    marketingConsentOn: customerNotificationChannel.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (Object.values(value).every((v) => v === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose at least one criterion. A segment with none would be every customer.',
      })
    }
    if (
      value.minTotalSpentHalalas !== undefined &&
      value.maxTotalSpentHalalas !== undefined &&
      value.minTotalSpentHalalas > value.maxTotalSpentHalalas
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The minimum spend is above the maximum, so nobody could match.',
        path: ['minTotalSpentHalalas'],
      })
    }
  })
export type SegmentCriteria = z.infer<typeof segmentCriteria>

export const segmentUpsert = z
  .object({
    name: nonEmpty.max(SEGMENT_NAME_MAX),
    criteria: segmentCriteria,
    /** The version the editor loaded; a stale save is a 409. Omit on create. */
    expectedVersion: versionNumber.optional(),
  })
  .strict()
export type SegmentUpsert = z.infer<typeof segmentUpsert>

/** `POST /crm/customer-segments/preview` — evaluate criteria without saving. */
export const segmentPreviewBody = z.object({ criteria: segmentCriteria }).strict()
export type SegmentPreviewBody = z.infer<typeof segmentPreviewBody>

/** How many members a list or audience page returns at most. */
export const SEGMENT_PAGE_MAX = 100
export const SEGMENT_AUDIENCE_MAX = 5_000

export interface SegmentView {
  id: string
  name: string
  /** Null for a legacy segment, which only has typed-in `legacyRules`. */
  criteria: SegmentCriteria | null
  legacyRules: string | null
  /** A snapshot, with the time it was taken — not a live figure. */
  memberCount: number
  countedAt: string | null
  version: number
  /** Human reading of the criteria, in both languages. */
  summary: { ar: string; en: string } | null
}

export interface SegmentMember {
  customerId: string
  name: string
  type: 'individual' | 'fleet'
  vehicleCount: number
  totalSpentHalalas: number
  lastVisitAt: string | null
  /** Channels this customer may be marketed to on right now. */
  marketingChannels: Array<'email' | 'sms' | 'whatsapp'>
}

export interface SegmentPreview {
  /** Customers who match the criteria, whatever their consent. */
  count: number
  /** Of those, how many may be marketed to on each channel. */
  reachable: { email: number; sms: number; whatsapp: number }
  sample: SegmentMember[]
}

export interface SegmentMembersPage {
  total: number
  page: number
  pageSize: number
  rows: SegmentMember[]
}

export interface SegmentAudience {
  channel: 'email' | 'sms' | 'whatsapp'
  /** Customers who match the criteria. */
  matched: number
  /** Of those, how many have consent on this channel. */
  consented: number
  /** True when `recipients` was cut at `SEGMENT_AUDIENCE_MAX`. */
  truncated: boolean
  recipients: Array<{ customerId: string; name: string; address: string }>
}

/** How many recipients one `POST /crm/campaigns/:id/send` request may carry,
 *  typed by hand or resolved from a segment. A send is a sequence of provider
 *  calls inside the request; a larger audience needs a queued job this build
 *  does not have, so the route refuses rather than truncates or pretends. */
export const CAMPAIGN_SEND_RECIPIENTS_MAX = 100

/** What a segment-targeted dispatch reports beside the campaign row: the
 *  consent arithmetic at the moment of sending. The audience is resolved
 *  fresh on every send — never replayed from an earlier export — so a
 *  withdrawal between sends takes effect by itself. */
export interface CampaignSegmentSend {
  segmentId: string
  channel: 'sms' | 'whatsapp'
  /** Customers matching the segment's criteria when the send ran. */
  matched: number
  /** Of those, how many could be marketed to on the campaign's channel. */
  consented: number
  /** Recipients handed to the provider (consented customers with an address). */
  dispatched: number
}

const sar = (halalasValue: number) =>
  `${Math.floor(halalasValue / 100).toLocaleString('en-US')}${halalasValue % 100 ? `.${String(halalasValue % 100).padStart(2, '0')}` : ''}`

/** The criteria in words, once, for both languages — the list, the editor and
 *  the audit trail all print this, so they cannot describe the same segment
 *  three ways. Pure. */
export function describeSegment(criteria: SegmentCriteria): { ar: string; en: string } {
  const ar: string[] = []
  const en: string[] = []
  if (criteria.customerType) {
    ar.push(criteria.customerType === 'fleet' ? 'حساب أسطول' : 'عميل فرد')
    en.push(criteria.customerType === 'fleet' ? 'fleet account' : 'individual customer')
  }
  if (criteria.noVisitForDays !== undefined) {
    ar.push(`لم يزر منذ أكثر من ${criteria.noVisitForDays} يومًا`)
    en.push(`no visit in over ${criteria.noVisitForDays} days`)
  }
  if (criteria.minTotalSpentHalalas !== undefined) {
    ar.push(`إنفاق لا يقل عن ${sar(criteria.minTotalSpentHalalas)} ريال`)
    en.push(`spent at least SAR ${sar(criteria.minTotalSpentHalalas)}`)
  }
  if (criteria.maxTotalSpentHalalas !== undefined) {
    ar.push(`إنفاق لا يزيد على ${sar(criteria.maxTotalSpentHalalas)} ريال`)
    en.push(`spent at most SAR ${sar(criteria.maxTotalSpentHalalas)}`)
  }
  if (criteria.minVehicleCount !== undefined) {
    ar.push(`${criteria.minVehicleCount} مركبات على الأقل`)
    en.push(`at least ${criteria.minVehicleCount} vehicle${criteria.minVehicleCount === 1 ? '' : 's'}`)
  }
  if (criteria.servicedKeyword) {
    const { text, withinMonths } = criteria.servicedKeyword
    ar.push(`فُوتر بند يتضمن «${text}»${withinMonths ? ` خلال ${withinMonths} شهرًا` : ''}`)
    en.push(`invoiced for “${text}”${withinMonths ? ` in the last ${withinMonths} months` : ''}`)
  }
  if (criteria.marketingConsentOn) {
    const channel = { email: 'البريد', sms: 'الرسائل النصية', whatsapp: 'واتساب' }[criteria.marketingConsentOn]
    ar.push(`موافقة تسويقية عبر ${channel}`)
    en.push(`marketing consent on ${criteria.marketingConsentOn}`)
  }
  return { ar: ar.join(' + '), en: en.join(' + ') }
}
