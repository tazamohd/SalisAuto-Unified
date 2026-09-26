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
import { wasteMonthlyLimit } from './compliance'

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
  /** How many days before a tool's derived next-calibration date it counts as
   *  "due soon" on Equipment Calibration (BLK-013 wave 2, pack AF). Unset, the
   *  screen shows overdue and valid only and names the decision — the next due
   *  date itself needs no setting, it comes from each tool's own recorded
   *  interval. */
  'quality.calibrationDueSoonDays': {
    schema: z.number().int().min(1).max(365),
    module: 'quality',
    decision: 'D-070',
    description: 'Days before a tool’s next calibration date that it counts as due soon.',
  },
  /** The environmental permit's monthly limits, per waste type and unit
   *  (BLK-013 wave 2, pack AF). Environmental Compliance compares each month's
   *  collected quantities against them; unset, it shows the quantities with no
   *  limit and names the decision rather than assuming one. */
  'environment.monthlyWasteLimits': {
    schema: z.array(wasteMonthlyLimit).max(50),
    module: 'compliance',
    decision: 'D-071',
    description: 'The most of each waste type the permit allows to be disposed of per calendar month.',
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
