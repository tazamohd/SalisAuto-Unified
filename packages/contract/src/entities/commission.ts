/** Technician and advisor commissions (CC-07, checklist item N14).
 *
 *  A commission rule turns part of an invoice into an employee's earnings once
 *  the invoice reaches the trigger the garage chose — the job is delivered, or
 *  the invoice is paid. Every figure is integer halalas; a percentage is stored
 *  in basis points (`1000` = 10 %) so it is exact, the same convention as the
 *  VAT rate. The rule itself is written through `routes/commissions.ts`; the
 *  `commission_lines` that result are server-derived and read-only.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

export const commissionEarnerRole = z.enum(['technician', 'advisor'])
export type CommissionEarnerRole = z.infer<typeof commissionEarnerRole>

export const commissionScope = z.enum(['role', 'service', 'canned_job'])
export type CommissionScope = z.infer<typeof commissionScope>

export const commissionType = z.enum(['percentage', 'fixed'])
export type CommissionType = z.infer<typeof commissionType>

export const commissionBase = z.enum(['labour', 'parts', 'total'])
export type CommissionBase = z.infer<typeof commissionBase>

export const commissionTrigger = z.enum(['delivered', 'paid'])
export type CommissionTrigger = z.infer<typeof commissionTrigger>

export const commissionLineStatus = z.enum(['accrued', 'reversed'])
export type CommissionLineStatus = z.infer<typeof commissionLineStatus>

/** A commission line never changes state. A reversal is a second, negative line
 *  inserted as `reversed`; the accrued line it answers stays as it was, so the
 *  statement shows both. */
export const COMMISSION_LINE_STATUS_TRANSITIONS: Readonly<Record<CommissionLineStatus, readonly CommissionLineStatus[]>> = {
  accrued: [],
  reversed: [],
}

/** `rateBps` for a percentage rule, `fixedHalalas` for a fixed one. Exactly one
 *  is set, by the rule's `type`; the server holds that with a CHECK. */
export const commissionRuleCreate = z.object({
  name: nonEmpty.max(160),
  earnerRole: commissionEarnerRole,
  scope: commissionScope,
  service: z.enum([
    'maintenance',
    'repair',
    'diagnostic',
    'inspection',
    'tire_service',
    'body_paint',
    'ac_service',
    'oil_change',
  ]).optional(),
  cannedJobId: ulid.optional(),
  employeeId: ulid.optional(),
  type: commissionType,
  rateBps: z.number().int().min(0).max(1_000_000).optional(),
  fixedHalalas: halalas.optional(),
  base: commissionBase,
  trigger: commissionTrigger.default('paid'),
  active: z.boolean().default(true),
})
export type CommissionRuleCreate = z.infer<typeof commissionRuleCreate>

export const commissionRuleUpdate = commissionRuleCreate.partial()
export type CommissionRuleUpdate = z.infer<typeof commissionRuleUpdate>

export const commissionRuleRow = appRow({
  name: z.string(),
  earnerRole: commissionEarnerRole,
  scope: commissionScope,
  service: z.string().nullable(),
  cannedJobId: ulid.nullable(),
  employeeId: ulid.nullable(),
  type: commissionType,
  rateBps: z.number().int().min(0).nullable(),
  fixedHalalas: z.number().int().min(0).nullable(),
  base: commissionBase,
  trigger: commissionTrigger,
  active: z.boolean(),
})

export type CommissionRuleRow = z.infer<typeof commissionRuleRow>

export const commissionLineRow = appRow({
  commissionRuleId: ulid,
  invoiceId: ulid,
  creditNoteId: ulid.nullable(),
  reversesLineId: ulid.nullable(),
  employeeId: ulid,
  employeeName: z.string(),
  period: z.string(),
  baseKind: commissionBase,
  baseAmountHalalas: z.number().int().min(0),
  type: commissionType,
  rateBps: z.number().int().min(0).nullable(),
  fixedHalalas: z.number().int().min(0).nullable(),
  amountHalalas: z.number().int(),
  status: commissionLineStatus,
  trigger: commissionTrigger,
  earnedAt: z.string(),
})

export type CommissionLineRow = z.infer<typeof commissionLineRow>
