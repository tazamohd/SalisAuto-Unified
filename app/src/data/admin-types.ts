/** Lifecycles and allowed lists for the administration screens (BLK-013 wave
 *  2, pack AH), mirrored by hand from
 *  `packages/contract/src/entities/admin-platform.ts` because the app's data
 *  layer does not depend on `@salis/contract` (see `useCollection.ts`).
 *  `app/tests/unit/admin-types-parity.test.ts` imports the contract directly
 *  and asserts the two are identical, so the copy cannot drift silently.
 *
 *  The server is the rule — it refuses any other move with 422 — these are
 *  what the buttons and the placeholder picker read. */

export type SubscriptionRequestStatus = 'pending' | 'approved' | 'rejected'
export const SUBSCRIPTION_REQUEST_TRANSITIONS: Readonly<Record<SubscriptionRequestStatus, readonly SubscriptionRequestStatus[]>> = {
  pending: ['approved', 'rejected'],
  approved: [],
  rejected: [],
}

export type MessageTemplateStatus = 'draft' | 'active' | 'archived'
export const MESSAGE_TEMPLATE_TRANSITIONS: Readonly<Record<MessageTemplateStatus, readonly MessageTemplateStatus[]>> = {
  draft: ['active', 'archived'],
  active: ['draft', 'archived'],
  archived: ['draft'],
}

export type MessageTemplatePurpose = 'invoice' | 'estimate' | 'job_card' | 'appointment_reminder' | 'vehicle_ready' | 'general'

const COMMON_PLACEHOLDERS = ['organization.name', 'organization.vatNumber', 'branch.name', 'customer.name'] as const

export const TEMPLATE_PLACEHOLDERS: Readonly<Record<MessageTemplatePurpose, readonly string[]>> = {
  invoice: [...COMMON_PLACEHOLDERS, 'invoice.number', 'invoice.issueDate', 'invoice.totalSar', 'invoice.vatSar', 'vehicle.plate'],
  estimate: [...COMMON_PLACEHOLDERS, 'estimate.number', 'estimate.totalSar', 'vehicle.plate', 'vehicle.makeModel'],
  job_card: [...COMMON_PLACEHOLDERS, 'job.code', 'job.stage', 'vehicle.plate', 'vehicle.makeModel'],
  appointment_reminder: [...COMMON_PLACEHOLDERS, 'appointment.date', 'appointment.time', 'vehicle.plate'],
  vehicle_ready: [...COMMON_PLACEHOLDERS, 'job.code', 'vehicle.plate', 'vehicle.makeModel'],
  general: [...COMMON_PLACEHOLDERS],
}

/** Every `{{ name }}` in `text`, in order of first appearance. */
export function templatePlaceholders(text: string): string[] {
  const seen: string[] = []
  for (const match of text.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)) {
    const name = (match[1] ?? '').trim()
    if (!seen.includes(name)) seen.push(name)
  }
  return seen
}

export function unknownPlaceholders(purpose: MessageTemplatePurpose, text: string): string[] {
  const allowed = TEMPLATE_PLACEHOLDERS[purpose]
  return templatePlaceholders(text).filter((name) => !allowed.includes(name))
}

export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024
