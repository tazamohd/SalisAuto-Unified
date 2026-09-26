/** Organization configuration: the business values a screen needs that no
 *  ledger can answer and this codebase may not invent.
 *
 *  Each key names its type, the permission module that governs it (viewing
 *  needs `<module>:v`, changing it `<module>:e`), and the open decision it
 *  records in `project-control/DECISIONS.md`. Until an organization sets a key
 *  it is **unconfigured**: the API reports `configured: false` and
 *  `value: null`, and the screens that depend on it say so. There are no
 *  defaults here on purpose — a default is the decision taken silently on the
 *  organization's behalf, which is the fabrication this catalog exists to
 *  stop.
 *
 *  Adding a key: add it below with its schema, module and decision id, and add
 *  the matching `[D]` row to DECISIONS.md. Nothing else changes — the route,
 *  the table and the settings screen read this catalog. */
import { z } from 'zod'
import type { ModuleId } from '../rbac'

export interface OrgSettingDef {
  /** What a valid value is. Checked on every write. */
  schema: z.ZodTypeAny
  /** Viewing needs `<module>:v`; changing needs `<module>:e`. */
  module: ModuleId
  /** The `[D]` entry in project-control/DECISIONS.md this key records. */
  decision: string
  /** One sentence: what the value decides. */
  description: string
}

export const ORG_SETTINGS = {
  /** Which calendar month the financial year opens in. Period filters on the
   *  finance and BI screens ("this fiscal year", "YTD") are computed from it;
   *  unset, those screens offer calendar periods only and say why. */
  'finance.fiscalYearStartMonth': {
    schema: z.number().int().min(1).max(12),
    module: 'accounting',
    decision: 'D-001',
    description: 'The calendar month (1–12) the financial year starts in.',
  },
  /* BLK-013 wave 2 — pack AE (portals). */
  /** How long after a vehicle's last recorded service the next one is due.
   *  The customer portal's service reminders are derived from it and from
   *  `vehicles.last_service_at`; unset, the reminders list upcoming
   *  appointments only and say that service-due dates are not configured.
   *  In the `portal.` namespace because customers read it (0032 lets portal
   *  principals read `portal.*` keys and nothing else). */
  'portal.serviceIntervalDays': {
    schema: z.number().int().min(1).max(1095),
    module: 'settings',
    decision: 'D-050',
    description: 'Days after a vehicle’s last recorded service at which the next service is due.',
  },
  /** The time zone the workshop keeps time in. A clock-in is stamped as an
   *  instant; which *work date* it falls on and the `HH:MM` it shows are
   *  that instant in this zone. Unset, the technician time clock refuses to
   *  punch rather than guess a zone. */
  'hr.timeZone': {
    schema: z.string().min(1).max(64).refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone })
        return true
      } catch {
        return false
      }
    }, 'an IANA time zone such as Asia/Riyadh'),
    module: 'hr',
    decision: 'D-051',
    description: 'The IANA time zone work dates and clock times are recorded in.',
  },
  /** A standard working day, in minutes. Overtime on the technician time
   *  clock is recorded minutes beyond it; unset, no overtime figure is shown. */
  'hr.standardDailyMinutes': {
    schema: z.number().int().min(1).max(24 * 60),
    module: 'hr',
    decision: 'D-052',
    description: 'Minutes in a standard working day; time recorded beyond it counts as overtime.',
  },
} as const satisfies Record<string, OrgSettingDef>

export type OrgSettingKey = keyof typeof ORG_SETTINGS
export type OrgSettingValue<K extends OrgSettingKey> = z.infer<(typeof ORG_SETTINGS)[K]['schema']>

export const orgSettingKey = z.enum(
  Object.keys(ORG_SETTINGS) as [OrgSettingKey, ...OrgSettingKey[]],
)

export function isOrgSettingKey(value: string): value is OrgSettingKey {
  return Object.prototype.hasOwnProperty.call(ORG_SETTINGS, value)
}

/** `PUT /org-settings/:key` body. The value is checked against the key's own
 *  schema by the route, since its type depends on the key. */
export const orgSettingPut = z.object({ value: z.unknown() })

export const orgSettingRow = z.object({
  key: z.string(),
  module: z.string(),
  decision: z.string(),
  description: z.string(),
  configured: z.boolean(),
  value: z.unknown().nullable(),
  updatedAt: z.string().nullable(),
  version: z.number().int().nullable(),
})
export type OrgSettingRow = z.infer<typeof orgSettingRow>
