/** Administration & platform (BLK-013 wave 2, pack AH).
 *
 *  The shapes behind the settings editor, the organization profile, the
 *  platform console (organizations and subscription-request review), message
 *  templates, the document store, the backup-run log and the customer CSV
 *  import. Each lifecycle is an explicit transition table, enforced by the
 *  server; the screens read the same tables to decide which buttons to show.
 */
import { z } from 'zod'
import { crNumber, isoDate, nonEmpty, vatNumber } from '../primitives'
import { transitionAllowed, type TransitionTable } from './compliance'
import type { SubscriptionRequestStatus } from './subscription'

/* ------------------------------------------------------ settings editor */

/** How the settings editor should render a key's input. Derived from the key's
 *  own Zod schema (and, for the unit, from the key-name suffix every catalog
 *  key already follows), so a key added to `ORG_DECISIONS` by any pack gets a
 *  typed input with no second declaration to keep in step. */
export type OrgDecisionInput =
  | {
      kind: 'integer'
      min: number | null
      max: number | null
      /** What one unit of the stored integer is. `halalas` and `bps` are shown
       *  converted (SAR, percent) and stored exact; the rest are shown as-is. */
      unit: 'halalas' | 'bps' | 'tenths' | 'days' | 'minutes' | 'month' | 'count'
    }
  | { kind: 'text'; format: 'timeZone' | 'plain'; maxLength: number | null }
  | { kind: 'json' }

interface ZodDefLike {
  typeName?: string
  checks?: { kind: string; value?: number }[]
  schema?: { _def: ZodDefLike }
  innerType?: { _def: ZodDefLike }
}

function unitOf(key: string): Extract<OrgDecisionInput, { kind: 'integer' }>['unit'] {
  if (/Halalas$/.test(key)) return 'halalas'
  if (/Bps$/.test(key)) return 'bps'
  if (/Tenths$/.test(key)) return 'tenths'
  if (/Days$/.test(key)) return 'days'
  if (/Minutes$/.test(key)) return 'minutes'
  if (/Month$/.test(key)) return 'month'
  return 'count'
}

/** The editor input for `key`, read off its schema. Anything that is not a
 *  plain integer or string — an array of limits, an object — is edited as JSON
 *  and still validated against the full schema by `PUT /org-decisions/:key`. */
export function describeOrgDecisionInput(key: string, schema: z.ZodTypeAny): OrgDecisionInput {
  let def = schema._def as ZodDefLike
  /* `.refine()` wraps the base type in ZodEffects; unwrap to read its checks. */
  while ((def.typeName === 'ZodEffects' && def.schema) || (def.typeName === 'ZodOptional' && def.innerType)) {
    def = (def.schema ?? def.innerType)!._def
  }
  if (def.typeName === 'ZodNumber') {
    const checks = def.checks ?? []
    const isInt = checks.some((c) => c.kind === 'int')
    if (isInt) {
      const min = checks.find((c) => c.kind === 'min')?.value ?? null
      const max = checks.find((c) => c.kind === 'max')?.value ?? null
      return { kind: 'integer', min, max, unit: unitOf(key) }
    }
    return { kind: 'json' }
  }
  if (def.typeName === 'ZodString') {
    const max = (def.checks ?? []).find((c) => c.kind === 'max')?.value ?? null
    return { kind: 'text', format: /timeZone$/i.test(key) ? 'timeZone' : 'plain', maxLength: max }
  }
  return { kind: 'json' }
}

/* ------------------------------------------------- organization profile */

/** `PATCH /organization` — the organization's own registration identity. The
 *  VAT number is stamped on every invoice and into its ZATCA QR, so it is
 *  checked against the same format the invoice schema uses; `null` clears a
 *  number (and blocks issuing again, which the invoice route already does). */
export const organizationProfileUpdate = z
  .object({
    name: nonEmpty.max(200),
    nameAr: z.string().trim().max(200).nullable(),
    vatNumber: vatNumber.nullable(),
    crNumber: crNumber.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change.')
export type OrganizationProfileUpdate = z.infer<typeof organizationProfileUpdate>

/* --------------------------------------- subscription review (platform) */

/** A filed plan change is reviewed once, by the platform. Approved and
 *  rejected are final: a tenant that wants another change files another
 *  request, so the history stays a history. */
export const SUBSCRIPTION_REQUEST_TRANSITIONS: TransitionTable<SubscriptionRequestStatus> = {
  pending: ['approved', 'rejected'],
  approved: [],
  rejected: [],
}

export function canTransitionSubscriptionRequest(
  from: SubscriptionRequestStatus,
  to: SubscriptionRequestStatus,
): boolean {
  return from !== to && transitionAllowed(SUBSCRIPTION_REQUEST_TRANSITIONS, from, to)
}

export const subscriptionReview = z.object({
  decision: z.enum(['approved', 'rejected']),
  /** Why — recorded in the audit row, not on the request. */
  note: z.string().trim().max(2000).optional(),
})
export type SubscriptionReview = z.infer<typeof subscriptionReview>

/* --------------------------------------------------- message templates */

export const messageTemplateChannel = z.enum(['sms', 'email', 'print'])
export type MessageTemplateChannel = z.infer<typeof messageTemplateChannel>

export const messageTemplatePurpose = z.enum([
  'invoice',
  'estimate',
  'job_card',
  'appointment_reminder',
  'vehicle_ready',
  'general',
])
export type MessageTemplatePurpose = z.infer<typeof messageTemplatePurpose>

export const messageTemplateLocale = z.enum(['en', 'ar'])

export const messageTemplateStatus = z.enum(['draft', 'active', 'archived'])
export type MessageTemplateStatus = z.infer<typeof messageTemplateStatus>

/** Draft → active → archived; an active template can be taken back to draft
 *  for editing and an archived one revived as a draft. Only a draft's text may
 *  change: an active template is what goes out, so it is edited by taking it
 *  back to draft first. */
export const MESSAGE_TEMPLATE_TRANSITIONS: TransitionTable<MessageTemplateStatus> = {
  draft: ['active', 'archived'],
  active: ['draft', 'archived'],
  archived: ['draft'],
}

/** The placeholders every template may use: facts about the organization, the
 *  branch and the customer that every message has. */
const COMMON_PLACEHOLDERS = ['organization.name', 'organization.vatNumber', 'branch.name', 'customer.name'] as const

/** The placeholders a template may use, by purpose. Each names a recorded field
 *  of the record the message is about; a placeholder outside the list is
 *  refused, because nothing could fill it and it would go out verbatim. */
export const TEMPLATE_PLACEHOLDERS: Readonly<Record<MessageTemplatePurpose, readonly string[]>> = {
  invoice: [...COMMON_PLACEHOLDERS, 'invoice.number', 'invoice.issueDate', 'invoice.totalSar', 'invoice.vatSar', 'vehicle.plate'],
  estimate: [...COMMON_PLACEHOLDERS, 'estimate.number', 'estimate.totalSar', 'vehicle.plate', 'vehicle.makeModel'],
  job_card: [...COMMON_PLACEHOLDERS, 'job.code', 'job.stage', 'vehicle.plate', 'vehicle.makeModel'],
  appointment_reminder: [...COMMON_PLACEHOLDERS, 'appointment.date', 'appointment.time', 'vehicle.plate'],
  vehicle_ready: [...COMMON_PLACEHOLDERS, 'job.code', 'vehicle.plate', 'vehicle.makeModel'],
  general: [...COMMON_PLACEHOLDERS],
}

const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g

/** Every `{{ name }}` in `text`, in order of first appearance. */
export function templatePlaceholders(text: string): string[] {
  const seen: string[] = []
  for (const match of text.matchAll(PLACEHOLDER)) {
    const name = (match[1] ?? '').trim()
    if (!seen.includes(name)) seen.push(name)
  }
  return seen
}

/** Placeholders in `text` that `purpose` does not allow. Empty when valid. */
export function unknownPlaceholders(purpose: MessageTemplatePurpose, text: string): string[] {
  const allowed = TEMPLATE_PLACEHOLDERS[purpose]
  return templatePlaceholders(text).filter((name) => !allowed.includes(name))
}

/** The longest body a channel carries. An SMS over ten segments is a letter. */
export const TEMPLATE_BODY_MAX: Readonly<Record<MessageTemplateChannel, number>> = {
  sms: 1000,
  email: 20_000,
  print: 20_000,
}

export const messageTemplateCreate = z.object({
  name: nonEmpty.max(160),
  channel: messageTemplateChannel,
  purpose: messageTemplatePurpose,
  locale: messageTemplateLocale,
  subject: z.string().trim().max(300).optional(),
  body: nonEmpty.max(20_000),
})
export type MessageTemplateCreate = z.infer<typeof messageTemplateCreate>

export const messageTemplateUpdate = z
  .object({
    name: nonEmpty.max(160),
    subject: z.string().trim().max(300).nullable(),
    body: nonEmpty.max(20_000),
    status: messageTemplateStatus,
  })
  .partial()
export type MessageTemplateUpdate = z.infer<typeof messageTemplateUpdate>

/* ------------------------------------------------------------ documents */

export const documentCategory = z.enum(['contract', 'licence', 'insurance', 'policy', 'certificate', 'other'])
export type DocumentCategory = z.infer<typeof documentCategory>

/** What the document store accepts: PDFs and the photo types inspection media
 *  already accepts. Each is checked against the file's own leading bytes as
 *  well as the declared type, so a renamed executable is refused. */
export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const
export type DocumentMimeType = (typeof DOCUMENT_MIME_TYPES)[number]

/** 20 MB — a scanned multi-page PDF, not an archive. */
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024

/** The metadata sent alongside an upload (query string: the multipart parser
 *  only reliably sees fields that precede the file part). */
export const documentUploadMeta = z.object({
  title: nonEmpty.max(200),
  category: documentCategory.default('other'),
  expiresOn: isoDate.optional(),
})

/** What may change after upload. The bytes may not: a different file is a new
 *  document. */
export const documentUpdate = z
  .object({
    title: nonEmpty.max(200),
    category: documentCategory,
    expiresOn: isoDate.nullable(),
    notes: z.string().max(2000).nullable(),
  })
  .partial()

/* --------------------------------------------------------- backup runs */

export const backupRunKind = z.enum(['backup', 'restore_drill'])
export const backupRunOutcome = z.enum(['succeeded', 'failed'])

/** One run recorded by ops tooling (`server/scripts/record-backup-run.ts`).
 *  Nothing in the application performs a backup; this is the log of what the
 *  operators' tooling reports it did. */
export const backupRunRecord = z.object({
  kind: backupRunKind,
  outcome: backupRunOutcome,
  startedAt: z.string().datetime({ offset: true }),
  completedAt: z.string().datetime({ offset: true }),
  /** The dump's identifier in whatever store holds it (a file name, an object
   *  key, a snapshot id). */
  dumpIdentifier: nonEmpty.max(300),
  sizeBytes: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  operator: nonEmpty.max(200),
  notes: z.string().max(4000).optional(),
})
export type BackupRunRecord = z.infer<typeof backupRunRecord>

/* ------------------------------------------------------ customer import */

/** The CSV header names a customer import reads, in the order a template file
 *  lists them. `name` and `phone` are required, as they are on the form. */
export const CUSTOMER_IMPORT_COLUMNS = ['name', 'phone', 'email', 'type', 'notes'] as const

export const customerImportRequest = z.object({
  /** The whole file, as text. Capped so an import is a batch, not a migration. */
  csv: z.string().min(1).max(2 * 1024 * 1024),
})

/** At most this many data rows per import. */
export const CUSTOMER_IMPORT_MAX_ROWS = 2000
