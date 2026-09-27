/** Document and message templates (BLK-013) — the org's own wording for an
 *  estimate, an invoice, a job card, or an SMS / WhatsApp / email message, in
 *  Arabic or English, with `{{placeholders}}` where a real value goes.
 *
 *  **What a placeholder may be is declared here, per kind, and nowhere else.**
 *  A template that says `{{invoice.total}}` on an SMS kind that will never be
 *  handed an invoice would render as a literal brace pair in front of a
 *  customer, so an unknown name is refused at write time rather than
 *  discovered at send time. The same functions run in the browser (the form
 *  highlights the offending name) and on the server (`server/src/writers.ts`
 *  refuses the write), so the two cannot disagree about what is allowed.
 *
 *  **A preview is a preview.** `renderTemplate` substitutes values; the only
 *  values this package ships are `TEMPLATE_SAMPLE_VALUES`, which are obviously
 *  sample text (`[Sample] …`), and the preview endpoint labels every response
 *  `preview: true`. Nothing in this build renders a real invoice, estimate or
 *  message from a stored template yet — the print and dispatch paths use their
 *  own fixed layouts — and the screen says so.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

export const templateKind = z.enum(['estimate', 'invoice', 'job-card', 'sms', 'whatsapp', 'email'])
export type TemplateKind = z.infer<typeof templateKind>

export const templateLocale = z.enum(['ar', 'en'])
export type TemplateLocale = z.infer<typeof templateLocale>

export const templateStatus = z.enum(['draft', 'active', 'archived'])
export type TemplateStatus = z.infer<typeof templateStatus>

/** Longest body a template may carry. A printed document is a few pages of
 *  text at most; this bounds a runaway paste, not a real template. */
export const TEMPLATE_BODY_MAX = 20_000

/** Every template can name the shop and the customer and today's date. */
const COMMON = ['org.name', 'branch.name', 'customer.name', 'today'] as const

/** The placeholder allowlist, per kind.
 *
 *  Each name is a value the record the template is *for* actually carries — an
 *  estimate has a number, a total and a validity date; an invoice has a VAT
 *  amount and a due date; a job card has a technician. A message kind carries
 *  the fields a reminder or a ready-for-pickup notice needs. Adding a name here
 *  is a promise that whatever renders this kind can supply it. */
export const TEMPLATE_PLACEHOLDERS: Readonly<Record<TemplateKind, readonly string[]>> = {
  estimate: [...COMMON, 'estimate.number', 'estimate.total', 'estimate.validUntil', 'vehicle.plate', 'vehicle.makeModel'],
  invoice: [...COMMON, 'invoice.number', 'invoice.subtotal', 'invoice.vat', 'invoice.total', 'invoice.dueDate', 'vehicle.plate', 'org.vatNumber'],
  'job-card': [...COMMON, 'job.code', 'job.status', 'vehicle.plate', 'vehicle.makeModel', 'vehicle.mileage', 'technician.name'],
  sms: [...COMMON, 'vehicle.plate', 'appointment.date', 'appointment.time', 'job.code', 'invoice.total'],
  whatsapp: [...COMMON, 'vehicle.plate', 'appointment.date', 'appointment.time', 'job.code', 'invoice.total'],
  email: [...COMMON, 'vehicle.plate', 'appointment.date', 'appointment.time', 'job.code', 'estimate.number', 'estimate.total', 'invoice.number', 'invoice.total'],
}

/** Clearly-labelled sample text for the preview, one per placeholder name in
 *  any kind's allowlist. Every value is bracketed `[Sample]` / `[مثال]` so a
 *  preview can never be mistaken for a rendered document. */
export const TEMPLATE_SAMPLE_VALUES: Readonly<Record<TemplateLocale, Readonly<Record<string, string>>>> = {
  en: {
    'org.name': '[Sample] Workshop name',
    'org.vatNumber': '[Sample] VAT number',
    'branch.name': '[Sample] Branch name',
    'customer.name': '[Sample] Customer name',
    today: '[Sample] Today’s date',
    'estimate.number': '[Sample] Estimate number',
    'estimate.total': '[Sample] Estimate total',
    'estimate.validUntil': '[Sample] Valid-until date',
    'invoice.number': '[Sample] Invoice number',
    'invoice.subtotal': '[Sample] Subtotal',
    'invoice.vat': '[Sample] VAT amount',
    'invoice.total': '[Sample] Invoice total',
    'invoice.dueDate': '[Sample] Due date',
    'job.code': '[Sample] Job code',
    'job.status': '[Sample] Job status',
    'vehicle.plate': '[Sample] Plate',
    'vehicle.makeModel': '[Sample] Make and model',
    'vehicle.mileage': '[Sample] Mileage',
    'technician.name': '[Sample] Technician name',
    'appointment.date': '[Sample] Appointment date',
    'appointment.time': '[Sample] Appointment time',
  },
  ar: {
    'org.name': '[مثال] اسم الورشة',
    'org.vatNumber': '[مثال] الرقم الضريبي',
    'branch.name': '[مثال] اسم الفرع',
    'customer.name': '[مثال] اسم العميل',
    today: '[مثال] تاريخ اليوم',
    'estimate.number': '[مثال] رقم التقدير',
    'estimate.total': '[مثال] إجمالي التقدير',
    'estimate.validUntil': '[مثال] تاريخ انتهاء الصلاحية',
    'invoice.number': '[مثال] رقم الفاتورة',
    'invoice.subtotal': '[مثال] المجموع الفرعي',
    'invoice.vat': '[مثال] مبلغ الضريبة',
    'invoice.total': '[مثال] إجمالي الفاتورة',
    'invoice.dueDate': '[مثال] تاريخ الاستحقاق',
    'job.code': '[مثال] رقم أمر العمل',
    'job.status': '[مثال] حالة أمر العمل',
    'vehicle.plate': '[مثال] رقم اللوحة',
    'vehicle.makeModel': '[مثال] الطراز',
    'vehicle.mileage': '[مثال] عداد المسافة',
    'technician.name': '[مثال] اسم الفني',
    'appointment.date': '[مثال] تاريخ الموعد',
    'appointment.time': '[مثال] وقت الموعد',
  },
}

/** A placeholder's name: dotted lower-camel segments, `vehicle.plate`,
 *  `today`. Whitespace inside the braces is tolerated (`{{ vehicle.plate }}`). */
const NAME = /^[a-z][A-Za-z]*(?:\.[a-z][A-Za-z]*)*$/
const TOKEN = /\{\{([^{}]*)\}\}/g

export interface TemplateCheck {
  /** Distinct placeholder names used, in first-seen order. */
  used: string[]
  /** Names that are well-formed but not in this kind's allowlist. */
  unknown: string[]
  /** Brace pairs whose content is not a placeholder name at all
   *  (`{{ }}`, `{{Customer Name}}`), and unmatched `{{` / `}}`. */
  malformed: string[]
}

/** Reads every `{{…}}` in `text` and sorts it into used / unknown / malformed
 *  against `kind`'s allowlist. Pure, so the form and the server share it. */
export function checkTemplatePlaceholders(kind: TemplateKind, text: string): TemplateCheck {
  const allowed = new Set(TEMPLATE_PLACEHOLDERS[kind])
  const used: string[] = []
  const unknown: string[] = []
  const malformed: string[] = []
  const seen = new Set<string>()

  for (const match of text.matchAll(TOKEN)) {
    const raw = match[1] ?? ''
    const name = raw.trim()
    if (!NAME.test(name)) {
      if (!malformed.includes(match[0])) malformed.push(match[0])
      continue
    }
    if (seen.has(name)) continue
    seen.add(name)
    used.push(name)
    if (!allowed.has(name)) unknown.push(name)
  }

  /* An opening or closing pair left over once every well-formed token is
   * removed is a typo (`{{vehicle.plate}` / `vehicle.plate}}`) that would
   * otherwise print braces at a customer. */
  const residue = text.replace(TOKEN, '')
  if (residue.includes('{{')) malformed.push('{{')
  if (residue.includes('}}')) malformed.push('}}')

  return { used, unknown, malformed }
}

/** The first problem with a template's text, as a sentence, or null. */
export function templateProblem(kind: TemplateKind, text: string): string | null {
  const check = checkTemplatePlaceholders(kind, text)
  if (check.malformed.length > 0) {
    return `Malformed placeholder: ${check.malformed[0]}. Use {{name}} with a listed name.`
  }
  if (check.unknown.length > 0) {
    return `"${check.unknown[0]}" is not a placeholder a ${kind} template can use.`
  }
  return null
}

/** Substitutes `values` into `text`. A name with no value is left as written,
 *  so a gap in the values is visible in the output rather than silently
 *  blanked. */
export function renderTemplate(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(TOKEN, (whole, raw: string) => {
    const name = raw.trim()
    return Object.prototype.hasOwnProperty.call(values, name) ? (values[name] as string) : whole
  })
}

/** Only an email carries a subject line. */
export const templateCreate = z
  .object({
    name: nonEmpty.max(120),
    kind: templateKind,
    locale: templateLocale,
    subject: z.string().max(200).optional(),
    body: nonEmpty.max(TEMPLATE_BODY_MAX),
    status: templateStatus.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    for (const field of ['body', 'subject'] as const) {
      const text = value[field]
      if (!text) continue
      const problem = templateProblem(value.kind, text)
      if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem, path: [field] })
    }
    if (value.subject && value.kind !== 'email') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only an email template has a subject.', path: ['subject'] })
    }
  })
export type TemplateCreate = z.infer<typeof templateCreate>

/** An update may change any field; the placeholder check runs in the writer
 *  against the *merged* row, because a body valid for one kind can become
 *  invalid when only the kind changes. */
export const templateUpdate = z.object({
  name: nonEmpty.max(120).optional(),
  kind: templateKind.optional(),
  locale: templateLocale.optional(),
  subject: z.string().max(200).nullable().optional(),
  body: nonEmpty.max(TEMPLATE_BODY_MAX).optional(),
  status: templateStatus.optional(),
}).strict()
export type TemplateUpdate = z.infer<typeof templateUpdate>

/** `POST /document-templates/preview` — a draft rendered with sample values.
 *  Takes the text rather than an id so an unsaved edit can be previewed. */
export const templatePreviewBody = z.object({
  kind: templateKind,
  locale: templateLocale,
  subject: z.string().max(200).optional(),
  body: z.string().max(TEMPLATE_BODY_MAX),
})
export type TemplatePreviewBody = z.infer<typeof templatePreviewBody>

export interface TemplatePreview {
  /** Always true. A preview substitutes sample text, never a real record. */
  preview: true
  kind: TemplateKind
  locale: TemplateLocale
  subject: string | null
  body: string
  used: string[]
  unknown: string[]
  malformed: string[]
}
