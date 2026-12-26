/** Organization and branch settings (BLK-013, pack P).
 *
 *  `Settings.tsx` and `AdvancedSettings.tsx` rendered an honest gap naming
 *  `workshopSettings`: the prototype's workshop phone, business hours,
 *  notification toggles and so on were `useState` literals that saved nowhere.
 *  `org_settings` (drizzle/0035) is where they now live — one org-level row
 *  (`branch_id` NULL) plus at most one live override row per branch — and
 *  `routes/org-settings.ts` is the only writer.
 *
 *  **Two patch shapes, on purpose.** A branch may override what is genuinely a
 *  property of a site (its phone, its opening hours, whether it notifies by
 *  email/SMS). Invoice terms/footer, locale defaults and display prefixes are
 *  properties of the legal entity — one VAT registration, one set of invoice
 *  wording — so they are org-only. `.strict()` on the branch shape turns an
 *  org-only key sent to the branch route into a 400 naming the field, and the
 *  table's `org_settings_org_only_fields_chk` CHECK refuses the same thing at
 *  the database.
 *
 *  **PATCH semantics.** Omitted = unchanged; `null` = clear. On the org row a
 *  cleared field reads as "not configured" (the screen says so rather than
 *  inventing a default); on a branch row it means "inherit the org value".
 *
 *  **Deliberately absent:**
 *  - the VAT rate — deployment configuration read from the environment by the
 *    pricing rule and the tax return (`routes/organization.ts`); an editable
 *    copy here would be a control the enforcement ignores;
 *  - 2FA / session timeout / audit-log toggles — enforced by auth deployment
 *    config, and audit is always on; shown read-only from `/security/summary`;
 *  - backup and retention — no backup mechanism exists to obey them.
 *
 *  **No lifecycle.** There is no status column, so there is no LIFECYCLES entry
 *  and no transition table (`rules/transitions.ts`).
 */
import { z } from 'zod'
import { phone } from '../primitives'

/** The document kinds a display prefix may label. A closed set: a prefix is a
 *  presentation label only and never touches `document_sequences`, a stored
 *  code or a ZATCA-stamped number. */
export const DISPLAY_PREFIX_DOCS = [
  'invoice',
  'receipt',
  'creditNote',
  'estimate',
  'jobCard',
  'purchaseOrder',
  'requisition',
] as const
export type DisplayPrefixDoc = (typeof DISPLAY_PREFIX_DOCS)[number]

/** 24-hour wall-clock time, `HH:MM`. String comparison orders these correctly
 *  because both parts are zero-padded. */
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM (24h)')

/** One weekday's hours. `day` is `Date#getDay()` numbering (0 = Sunday); the
 *  screen orders Saturday-first for the Saudi week. One interval per day and
 *  no overnight shift (`closesAt > opensAt`) — split and overnight shifts can
 *  extend this shape later without a migration, it is jsonb. */
export const businessHoursDay = z
  .object({
    day: z.number().int().min(0).max(6),
    closed: z.boolean(),
    opensAt: hhmm.nullable(),
    closesAt: hhmm.nullable(),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.closed) {
      if (d.opensAt || d.closesAt) {
        ctx.addIssue({ code: 'custom', message: 'a closed day has no hours', path: ['opensAt'] })
      }
      return
    }
    if (!d.opensAt || !d.closesAt) {
      ctx.addIssue({ code: 'custom', message: 'opening and closing time are required', path: ['opensAt'] })
    } else if (d.closesAt <= d.opensAt) {
      ctx.addIssue({ code: 'custom', message: 'closing time must be after opening time', path: ['closesAt'] })
    }
  })

/** Exactly seven days, each weekday once. A partial week is refused rather
 *  than guessed at — "not listed" is not the same claim as "closed". */
export const businessHours = z
  .array(businessHoursDay)
  .length(7, 'give all seven days')
  .refine((days) => new Set(days.map((d) => d.day)).size === 7, 'each weekday exactly once')

/** An IANA zone the runtime actually knows, checked the only reliable way:
 *  asking `Intl` to format in it. */
export const ianaTimezone = z
  .string()
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz })
      return true
    } catch {
      return false
    }
  }, 'not a time zone')

export const displayPrefix = z
  .string()
  .regex(/^[A-Z0-9][A-Z0-9-]{0,11}$/, 'A–Z, 0–9 and "-" only, up to 12')

export const displayPrefixes = z
  .object({
    invoice: displayPrefix.optional(),
    receipt: displayPrefix.optional(),
    creditNote: displayPrefix.optional(),
    estimate: displayPrefix.optional(),
    jobCard: displayPrefix.optional(),
    purchaseOrder: displayPrefix.optional(),
    requisition: displayPrefix.optional(),
  })
  .strict()
export type DisplayPrefixes = z.infer<typeof displayPrefixes>

/** Free text that clears to null when blank, so "I emptied the box" and
 *  "not configured" are one state rather than two. */
const clearableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()

/** What a branch override may carry. */
export const branchSettingsPatch = z
  .object({
    contactPhone: phone.nullable().optional(),
    businessHours: businessHours.nullable().optional(),
    notifyEmail: z.boolean().nullable().optional(),
    notifySms: z.boolean().nullable().optional(),
  })
  .strict()

/** What the org-level row may carry: every branch field plus the legal-entity
 *  ones. */
export const orgSettingsPatch = branchSettingsPatch
  .extend({
    invoiceTerms: clearableText(2000),
    invoiceTermsAr: clearableText(2000),
    invoiceFooter: clearableText(500),
    invoiceFooterAr: clearableText(500),
    defaultLanguage: z.enum(['ar', 'en']).nullable().optional(),
    timezone: ianaTimezone.nullable().optional(),
    calendar: z.enum(['gregory', 'islamic-umalqura']).nullable().optional(),
    displayPrefixes: displayPrefixes.nullable().optional(),
    /** How far (whole km) a reading may fall below the vehicle's highest
     *  earlier reading before it is treated as a rollback (CC-04). Null is
     *  "not configured", which the server reads as zero. Org-only: the rule is
     *  about the org's record, not one branch's. */
    odometerRollbackToleranceKm: z.number().int().min(0).max(1_000_000).nullable().optional(),
    /** Billed over clocked hours a technician is expected to reach, in whole
     *  percent. Null is "no target set", and none is shown. Org-only. */
    technicianEfficiencyTargetPct: z.number().int().min(1).max(200).nullable().optional(),
  })
  .strict()

export type OrgSettingsPatch = z.infer<typeof orgSettingsPatch>
export type BranchSettingsPatch = z.infer<typeof branchSettingsPatch>
export type BusinessHoursDay = z.infer<typeof businessHoursDay>
/** Where an effective value came from: the branch override, the org default,
 *  or nowhere ("not configured"). */
export type SettingSource = 'branch' | 'org' | 'unset'

export const ORG_SETTING_FIELDS = Object.keys(orgSettingsPatch.shape) as (keyof OrgSettingsPatch)[]
export const BRANCH_SETTING_FIELDS = Object.keys(branchSettingsPatch.shape) as (keyof BranchSettingsPatch)[]
