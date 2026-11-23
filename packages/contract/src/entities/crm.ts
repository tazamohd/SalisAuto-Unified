/** CRM — leads, opportunities and tasks (`DATA_MODEL.md` §CRM).
 *
 *  The lead pipeline the design renders carries free-text stages
 *  (`"Qualified"`, `"negotiation"`) whose casing and vocabulary differ between
 *  leads and opportunities, so `stage` is a bounded string rather than an enum:
 *  an enum here would reject a value the seed itself loads from the fixtures.
 *  Money is halalas; a client never sends a formatted `"45,000 SAR"`.
 */
import { z } from 'zod'
import { email, halalas, isoDate, nonEmpty, phone } from '../primitives'
import { appRow } from './common'

/* ------------------------------------------------------------------- leads */

export const leadCreate = z.object({
  name: nonEmpty.max(160),
  /* Audit H8 (`drizzle/0175`): a lead without a phone cannot be contacted.
   * Optional *here* because rows predate the column; the form requires it. */
  phone: phone.nullable().optional(),
  email: email.nullable().optional(),
  company: z.string().max(200).optional(),
  valueHalalas: halalas.default(0),
  source: z.string().max(64).optional(),
  stage: nonEmpty.max(32).default('new'),
  leadDate: isoDate.optional(),
  score: z.number().int().min(0).max(100).optional(),
})

export const leadUpdate = leadCreate.partial()

export type LeadCreate = z.infer<typeof leadCreate>
export type LeadUpdate = z.infer<typeof leadUpdate>

export const leadRow = appRow({
  name: z.string(),
  /* Audit H8: how the lead is contacted. Empty string when a legacy row
   * predates the columns. */
  phone: z.string(),
  email: z.string(),
  company: z.string(),
  value: z.string(),
  source: z.string(),
  stage: z.string(),
  date: z.string(),
  score: z.number().int(),
})

export type LeadRow = z.infer<typeof leadRow>

/** Converting a lead to an opportunity. Everything the new opportunity needs
 *  that the lead does not already carry: the design's lead has no owner,
 *  probability or close date, so the convert action supplies them. All
 *  optional — a conversion with no extra input still produces a coherent
 *  opportunity from the lead's own fields. */
export const leadConvertBody = z.object({
  ownerName: z.string().max(200).optional(),
  probabilityPct: z.number().int().min(0).max(100).optional(),
  closeDate: isoDate.optional(),
  stage: nonEmpty.max(32).optional(),
})

export type LeadConvertBody = z.infer<typeof leadConvertBody>

/* ----------------------------------------------------------- opportunities */

export const opportunityCreate = z.object({
  name: nonEmpty.max(160),
  company: z.string().max(200).optional(),
  valueHalalas: halalas.default(0),
  stage: nonEmpty.max(32),
  probabilityPct: z.number().int().min(0).max(100).optional(),
  closeDate: isoDate.optional(),
  ownerName: z.string().max(200).optional(),
})

export const opportunityUpdate = opportunityCreate.partial()

export type OpportunityCreate = z.infer<typeof opportunityCreate>
export type OpportunityUpdate = z.infer<typeof opportunityUpdate>

export const opportunityRow = appRow({
  name: z.string(),
  company: z.string(),
  value: z.string(),
  stage: z.string(),
  prob: z.string(),
  close: z.string(),
  owner: z.string(),
})

export type OpportunityRow = z.infer<typeof opportunityRow>

/* --------------------------------------------------------------- crm tasks */

export const crmTaskPriority = z.enum(['low', 'medium', 'high', 'urgent'])
export type CrmTaskPriority = z.infer<typeof crmTaskPriority>

export const crmTaskStatus = z.enum(['todo', 'in_progress', 'done'])
export type CrmTaskStatus = z.infer<typeof crmTaskStatus>

/** The CRM task lifecycle (enforced by `checkTransition('crmTask', …)`).
 *
 *  A to-do list, not a workflow: any state may move to any other, and
 *  reopening a done task is normal. The table is still declared so a status it
 *  does not recognise fails closed. */
export const CRM_TASK_STATUS_TRANSITIONS: Readonly<Record<CrmTaskStatus, readonly CrmTaskStatus[]>> = {
  todo: ['in_progress', 'done'],
  in_progress: ['todo', 'done'],
  done: ['todo', 'in_progress'],
}

export const crmTaskCreate = z.object({
  title: nonEmpty.max(300),
  assignedTo: z.string().max(200).optional(),
  dueDate: isoDate.optional(),
  priority: crmTaskPriority.default('medium'),
  status: crmTaskStatus.default('todo'),
  type: z.string().max(24).optional(),
})

export const crmTaskUpdate = crmTaskCreate.partial()

export type CrmTaskCreate = z.infer<typeof crmTaskCreate>
export type CrmTaskUpdate = z.infer<typeof crmTaskUpdate>

export const crmTaskRow = appRow({
  title: z.string(),
  assigned: z.string(),
  due: z.string(),
  priority: crmTaskPriority,
  status: crmTaskStatus,
  type: z.string(),
})

export type CrmTaskRow = z.infer<typeof crmTaskRow>

/* ---------------------------------------------------------------- campaigns */

/** Free-text like `stage` above: the design's campaigns mix casings
 *  (`"email"`/`"SMS"`) the seed loads as-is, so `type`/`status` stay bounded
 *  strings rather than enums that would reject them. */
export const campaignCreate = z.object({
  name: nonEmpty.max(200),
  type: nonEmpty.max(24).default('email'),
  status: nonEmpty.max(24).default('draft'),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  budgetHalalas: halalas.default(0),
})

export const campaignUpdate = campaignCreate.partial()

export type CampaignCreate = z.infer<typeof campaignCreate>
export type CampaignUpdate = z.infer<typeof campaignUpdate>

export const campaignRow = appRow({
  name: z.string(),
  type: z.string(),
  status: z.string(),
  start: z.string(),
  end: z.string(),
  reach: z.number().int(),
  opens: z.number().int(),
  clicks: z.number().int(),
  conversions: z.number().int(),
  budget: z.string(),
  spent: z.string(),
})

export type CampaignRow = z.infer<typeof campaignRow>

/** `POST /crm/campaigns/:id/send` — dispatches an sms/whatsapp campaign to its
 *  provider. Empty body: there is nothing to choose, since this deployment
 *  resolves no per-campaign recipient list for the caller to target. */
export const campaignSendBody = z.object({}).optional()

export type CampaignSendBody = z.infer<typeof campaignSendBody>
