/** Data retention: the data-class taxonomy, and the per-tenant policy that
 *  says how long each class is kept (V5-04, checklist P0-16).
 *
 *  Three things live here, and the order matters.
 *
 *  **1. The taxonomy.** `DATA_CLASSES` is the list of named categories of data
 *  a tenant holds. It is the vocabulary every other piece of privacy work
 *  speaks: retention (this task, time-based) and a data-subject erasure
 *  request (OC-03, request-based) are the *same erasure over the same classes*
 *  with different triggers, so the classes are defined once, here, and not a
 *  second time inside either feature. A class names the tables it covers, the
 *  date the clock runs from, and whether the law requires the record to be
 *  kept.
 *
 *  **2. Exemption is a property of the class, not a setting.** A record the
 *  law requires us to keep — a tax invoice, its ZATCA clearance, the
 *  accounting entry behind it, the audit trail, the evidence of a consent —
 *  carries `exempt: true` in this file, in code. There is deliberately no
 *  tenant setting that can flip it, because the one thing a retention feature
 *  must never do is offer a checkbox that deletes a statutory record. The
 *  server refuses a policy on an exempt class (422) and the job skips it, so
 *  the rule is enforced twice and stated once.
 *
 *  **3. The periods are NOT here.** How many months a class is kept is a
 *  per-tenant setting with no shipped default, and every policy carries a
 *  counsel confirmation before it can act. This file hard-codes no legal
 *  period for a reason: the retention periods Saudi PDPL, the tax regulation
 *  and the companies law actually require are a legal question this repository
 *  cannot answer, and a number shipped as a default would be read as advice.
 *  See `RETENTION_COUNSEL_NOTICE`, which both the API and the screen render,
 *  and `docs/gov-access/pdpl-retention.md` for the open questions.
 *
 *  What "due" means is uniform: a row is due when the date its class counts
 *  from is older than the policy's period. What *happens* then is the policy's
 *  `action` — `anonymise` (overwrite the identifying columns in place) or
 *  `archive` (snapshot the whole row into the append-only archive first, then
 *  anonymise it). Neither deletes a row: a row that vanished could not be
 *  shown to have been handled, and the archive is what makes `archive`
 *  honestly different from `anonymise` rather than a second word for it.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { localizedMessage, type LocalizedMessage } from './document-verification'

/** What a policy does to a row that is due.
 *
 *  - `anonymise` — the identifying columns are overwritten in place. The row
 *    survives, so the figures built on it (how many jobs, what revenue) do
 *    not move; the person behind it is no longer identifiable from it.
 *  - `archive` — the whole row is first copied into `retention_archives`
 *    (append-only, read by nothing in the product), and then anonymised. Use
 *    it where the record may still be needed in full for a dispute, and the
 *    operational table should stop carrying the person's details.
 *
 *  Deletion is not an action. See the file header. */
export const retentionAction = z.enum(['anonymise', 'archive'])
export type RetentionAction = z.infer<typeof retentionAction>

export const RETENTION_ACTIONS: readonly RetentionAction[] = ['anonymise', 'archive']

/** The classes. Add a class here, give it an eraser on the server, and both
 *  retention and a future subject-request erasure gain it at once. */
export const dataClassId = z.enum([
  'customer_contact',
  'vehicle_owner',
  'lead_contact',
  'call_log_contact',
  'marketing_consent',
  'audit_trail',
  'tax_invoice',
  'accounting_ledger',
])

export type DataClassId = z.infer<typeof dataClassId>

/** One entry in the taxonomy. */
export interface DataClass {
  id: DataClassId
  /** The label both languages render. Not a `t()` key: the class list is data
   *  the API returns, so the wording travels with it. */
  label: LocalizedMessage
  /** What this class covers, in a sentence an administrator can act on. */
  description: LocalizedMessage
  /** The tables the eraser touches. Named so the screen can say what a policy
   *  reaches, and so a reviewer can check the claim against the schema. */
  tables: readonly string[]
  /** The date the retention clock runs from, in words. The column itself is
   *  the eraser's business (`server/src/retention/erasers/`). */
  countedFrom: LocalizedMessage
  /** True when the law requires the record to be kept. Exempt classes accept
   *  no policy and are never touched by the job. */
  exempt: boolean
  /** Why it is exempt — the obligation, not a legal opinion. Null when the
   *  class is not exempt. */
  exemptReason: LocalizedMessage | null
  /** The action that fits this class, offered as the default on the screen.
   *  Null for an exempt class, which has no action. */
  suggestedAction: RetentionAction | null
}

/** The taxonomy itself.
 *
 *  Every `tables` entry is a real table in `server/src/db/schema.ts`, and
 *  `tests/retention.test.ts` asserts that — a class naming a table that does
 *  not exist would be a policy an administrator could set and the job could
 *  never honour. */
export const DATA_CLASSES: readonly DataClass[] = [
  {
    id: 'customer_contact',
    label: { en: 'Customer contact details', ar: 'بيانات الاتصال بالعميل' },
    description: {
      en: 'The name, phone number, email address and free-text notes on a customer record.',
      ar: 'الاسم ورقم الهاتف والبريد الإلكتروني والملاحظات النصية في سجل العميل.',
    },
    tables: ['customers'],
    countedFrom: { en: 'the customer’s last visit', ar: 'آخر زيارة للعميل' },
    exempt: false,
    exemptReason: null,
    suggestedAction: 'anonymise',
  },
  {
    id: 'vehicle_owner',
    label: { en: 'Vehicle owner details', ar: 'بيانات مالك المركبة' },
    description: {
      en: 'The owner name and VIN recorded against a vehicle. The plate is kept: the workshop’s own job history is filed under it.',
      ar: 'اسم المالك ورقم الهيكل المسجلان على المركبة. تُحفظ اللوحة لأن سجل أعمال الورشة مُرتَّب بها.',
    },
    tables: ['vehicles'],
    countedFrom: { en: 'the vehicle’s last service', ar: 'آخر صيانة للمركبة' },
    exempt: false,
    exemptReason: null,
    suggestedAction: 'anonymise',
  },
  {
    id: 'lead_contact',
    label: { en: 'Marketing lead details', ar: 'بيانات العملاء المحتملين' },
    description: {
      en: 'The name and company on a lead that was never converted into a customer.',
      ar: 'الاسم والشركة في بيانات عميل محتمل لم يُحوَّل إلى عميل.',
    },
    tables: ['leads'],
    countedFrom: { en: 'the day the lead was received', ar: 'يوم استلام بيانات العميل المحتمل' },
    exempt: false,
    exemptReason: null,
    suggestedAction: 'anonymise',
  },
  {
    id: 'call_log_contact',
    label: { en: 'Call log details', ar: 'بيانات سجل المكالمات' },
    description: {
      en: 'The phone number, caller name and notes on a logged call. The call itself, its outcome and its duration are kept.',
      ar: 'رقم الهاتف واسم المتصل والملاحظات في مكالمة مسجلة. تُحفظ المكالمة نفسها ونتيجتها ومدتها.',
    },
    tables: ['call_logs'],
    countedFrom: { en: 'the day of the call', ar: 'يوم المكالمة' },
    exempt: false,
    exemptReason: null,
    suggestedAction: 'anonymise',
  },
  {
    id: 'marketing_consent',
    label: { en: 'Marketing consent records', ar: 'سجلات الموافقة التسويقية' },
    description: {
      en: 'Every marketing consent decision a customer has made, and the text they agreed to.',
      ar: 'كل قرار موافقة تسويقية اتخذه العميل، والنص الذي وافق عليه.',
    },
    tables: ['marketing_consent_records'],
    countedFrom: { en: 'not applicable — the record is kept', ar: 'لا ينطبق — السجل محفوظ' },
    exempt: true,
    exemptReason: {
      en: 'This is the evidence that a consent was given or withdrawn. Erasing it would remove the proof that the workshop was allowed to send what it sent. The table is append-only in the database.',
      ar: 'هذا هو الدليل على منح الموافقة أو سحبها. محوه يُزيل إثبات أن الورشة كانت مُصرَّحًا لها بإرسال ما أرسلته. والجدول غير قابل للتعديل في قاعدة البيانات.',
    },
    suggestedAction: null,
  },
  {
    id: 'audit_trail',
    label: { en: 'Audit trail', ar: 'سجل التدقيق' },
    description: {
      en: 'Who did what, when, and what the row looked like before and after.',
      ar: 'من فعل ماذا ومتى، وكيف كان السجل قبل التغيير وبعده.',
    },
    tables: ['audit_log'],
    countedFrom: { en: 'not applicable — the record is kept', ar: 'لا ينطبق — السجل محفوظ' },
    exempt: true,
    exemptReason: {
      en: 'The audit trail is the evidence every other control is checked against, including this one: the retention job writes its own audit rows. A retention policy that could trim it could hide its own work.',
      ar: 'سجل التدقيق هو الدليل الذي تُراجع به كل الضوابط الأخرى، ومنها هذا الضابط: فمهمة الاحتفاظ تكتب سجلات تدقيق خاصة بها. وسياسة احتفاظ قادرة على تقليمه قادرة على إخفاء عملها.',
    },
    suggestedAction: null,
  },
  {
    id: 'tax_invoice',
    label: { en: 'Tax invoices', ar: 'الفواتير الضريبية' },
    description: {
      en: 'Issued invoices, including the buyer details the e-invoicing regulation requires them to carry.',
      ar: 'الفواتير الصادرة، ومنها بيانات المشتري التي تُلزم لائحة الفوترة الإلكترونية بإدراجها.',
    },
    tables: ['invoices'],
    countedFrom: { en: 'not applicable — the record is kept', ar: 'لا ينطبق — السجل محفوظ' },
    exempt: true,
    exemptReason: {
      en: 'An issued tax invoice is a statutory record, and a cleared one has been reported to ZATCA with the details it carries. Changing it would also break the invoice hash chain. The retention period for tax records is a legal question — see docs/gov-access/pdpl-retention.md.',
      ar: 'الفاتورة الضريبية الصادرة سجل نظامي، والمعتمدة منها أُبلغت إلى هيئة الزكاة والضريبة والجمارك بما تحمله من بيانات. وتعديلها يقطع كذلك سلسلة بصمات الفواتير. ومدة الاحتفاظ بالسجلات الضريبية مسألة قانونية — راجع docs/gov-access/pdpl-retention.md.',
    },
    suggestedAction: null,
  },
  {
    id: 'accounting_ledger',
    label: { en: 'Accounting entries', ar: 'القيود المحاسبية' },
    description: {
      en: 'Journal entries and the lines that balance them.',
      ar: 'القيود اليومية والأسطر التي توازنها.',
    },
    tables: ['journal_entries'],
    countedFrom: { en: 'not applicable — the record is kept', ar: 'لا ينطبق — السجل محفوظ' },
    exempt: true,
    exemptReason: {
      en: 'The books are a statutory record, and an entry cannot be altered without unbalancing the ledger the database enforces. The retention period for accounting records is a legal question — see docs/gov-access/pdpl-retention.md.',
      ar: 'الدفاتر سجل نظامي، ولا يمكن تعديل قيد دون أن يفقد الدفتر توازنه الذي تفرضه قاعدة البيانات. ومدة الاحتفاظ بالسجلات المحاسبية مسألة قانونية — راجع docs/gov-access/pdpl-retention.md.',
    },
    suggestedAction: null,
  },
]

/** The class by id, or undefined for an id the taxonomy does not know. */
export function dataClassOf(id: string): DataClass | undefined {
  return DATA_CLASSES.find((entry) => entry.id === id)
}

/** The ids a policy may be written for — every class the law does not require
 *  us to keep. The server checks against this, not against a request field. */
export const ERASABLE_DATA_CLASSES: readonly DataClassId[] = DATA_CLASSES.filter(
  (entry) => !entry.exempt,
).map((entry) => entry.id)

/** The ids no policy may touch. */
export const EXEMPT_DATA_CLASSES: readonly DataClassId[] = DATA_CLASSES.filter(
  (entry) => entry.exempt,
).map((entry) => entry.id)

export function isExemptDataClass(id: string): boolean {
  return EXEMPT_DATA_CLASSES.includes(id as DataClassId)
}

/** The notice the API returns and the screen renders beside every period.
 *
 *  It is one definition because the wording is the product's whole position on
 *  retention periods: this system holds the number a tenant told it to hold,
 *  and it is not the source of the number. */
export const RETENTION_COUNSEL_NOTICE: LocalizedMessage = {
  en: 'Confirm with counsel. SALIS AUTO ships no retention period and recommends none: the period a record must or may be kept for is a legal question about your business. A policy does nothing until someone records that counsel has confirmed it.',
  ar: 'يجب التأكيد مع المستشار القانوني. لا يحدد SALIS AUTO أي مدة احتفاظ ولا يوصي بأي مدة: فالمدة التي يجب أو يجوز الاحتفاظ بسجل خلالها مسألة قانونية تتعلق بنشاطك. ولا تعمل أي سياسة قبل تسجيل تأكيد المستشار القانوني لها.',
}

/** The refusal a policy on an exempt class gets. */
export const RETENTION_EXEMPT_MESSAGE: LocalizedMessage = {
  en: 'This data class is exempt: the law requires the record to be kept, so no retention policy can be set for it.',
  ar: 'فئة البيانات هذه مستثناة: النظام يوجب الاحتفاظ بالسجل، فلا يمكن تحديد سياسة احتفاظ لها.',
}

/* ── the policy ────────────────────────────────────────────────────────────── */

/** The smallest and largest period a policy may carry.
 *
 *  Bounds, not advice. One month is the shortest period that is not
 *  effectively "immediately", and 600 months (50 years) is past any retention
 *  obligation a workshop is under — a figure outside this range is a typo, not
 *  a policy, and the shipped default is still *no period at all*. */
export const RETENTION_MIN_MONTHS = 1
export const RETENTION_MAX_MONTHS = 600

export const retentionPolicyUpsert = z.object({
  /** How long the class is kept, in months, counted from the class's own
   *  date. Null switches the period off: the policy stays, and the job stops
   *  acting on it. */
  retentionMonths: z
    .number()
    .int()
    .min(RETENTION_MIN_MONTHS)
    .max(RETENTION_MAX_MONTHS)
    .nullable(),
  action: retentionAction,
  /** Whether the job may act. False is the shipped state, and switching it on
   *  with no period or no counsel confirmation still does nothing — three
   *  independent switches, because the cost of this job running when it should
   *  not is data nobody can get back. */
  enabled: z.boolean(),
  /** Set true to record that counsel has confirmed this period. Recorded with
   *  the user who said so and the time they said it; clearing it (false) stops
   *  the job acting on the policy. */
  counselConfirmed: z.boolean(),
  /** What counsel said, or which advice this period comes from. Required when
   *  confirming: a confirmation with no reference cannot be relied on later. */
  counselNote: z.string().trim().max(500).nullable().optional(),
})

export type RetentionPolicyUpsert = z.infer<typeof retentionPolicyUpsert>

/** True when a policy is in a state the job will act on. The server and the
 *  screen both call this, so "will this run?" has one answer. */
export function retentionPolicyActive(policy: {
  enabled: boolean
  retentionMonths: number | null
  counselConfirmedAt: string | null
  exempt?: boolean
}): boolean {
  if (policy.exempt) return false
  return policy.enabled && policy.retentionMonths !== null && policy.counselConfirmedAt !== null
}

export const retentionPolicyRow = appRow({
  dataClass: dataClassId,
  retentionMonths: z.number().int().nullable(),
  action: retentionAction,
  enabled: z.boolean(),
  counselConfirmedAt: isoDateTime.nullable(),
  counselConfirmedBy: ulid.nullable(),
  counselConfirmedByName: z.string().nullable(),
  counselNote: z.string().nullable(),
})

export type RetentionPolicyRow = z.infer<typeof retentionPolicyRow>

/** A class as the screen sees it: the taxonomy entry, plus this tenant's
 *  policy if it has one, plus whether the job would act.
 *
 *  Composed by the server rather than joined by the client, so a class with no
 *  policy row and a class with a switched-off one are told apart by the party
 *  that knows the difference. */
export const retentionPolicyView = z.object({
  dataClass: dataClassId,
  label: localizedMessage,
  description: localizedMessage,
  tables: z.array(z.string()),
  countedFrom: localizedMessage,
  exempt: z.boolean(),
  exemptReason: localizedMessage.nullable(),
  suggestedAction: retentionAction.nullable(),
  /** Null when this tenant has never set a policy for the class. */
  policy: retentionPolicyRow.nullable(),
  /** Whether the job would act on this class tonight. */
  active: z.boolean(),
})

export type RetentionPolicyView = z.infer<typeof retentionPolicyView>

/* ── the runs ──────────────────────────────────────────────────────────────── */

/** Why a class was passed over on a run. Every skip has a named reason: a run
 *  that reported "0 rows" without saying why is indistinguishable from a job
 *  that is quietly broken. */
export const retentionSkipReason = z.enum([
  /** The class is exempt — the law requires the record. */
  'exempt',
  /** No policy row for this class in this tenant. */
  'no_policy',
  /** The policy is switched off. */
  'disabled',
  /** No period has been set. */
  'no_period',
  /** Nobody has recorded counsel's confirmation. */
  'counsel_not_confirmed',
  /** The policy is active and nothing was old enough. */
  'nothing_due',
  /** The class's eraser raised. The message is on the item's `error`, and the
   *  run's status stays `completed` with a non-zero `classes_failed`: one
   *  class tripping a constraint does not undo the classes that succeeded. */
  'failed',
])

export type RetentionSkipReason = z.infer<typeof retentionSkipReason>

export const retentionRunStatus = z.enum(['completed', 'failed'])
export type RetentionRunStatus = z.infer<typeof retentionRunStatus>

/** How a run was started. */
export const retentionRunTrigger = z.enum(['schedule', 'manual'])
export type RetentionRunTrigger = z.infer<typeof retentionRunTrigger>

export const retentionRunItemRow = z.object({
  dataClass: dataClassId,
  action: retentionAction.nullable(),
  rowsAffected: z.number().int().min(0),
  /** Null when the class was acted on. */
  skipReason: retentionSkipReason.nullable(),
  /** The driver's message when this class failed, null otherwise. A failure
   *  on one class does not stop the others. */
  error: z.string().nullable(),
})

export type RetentionRunItemRow = z.infer<typeof retentionRunItemRow>

export const retentionRunRow = appRow({
  trigger: retentionRunTrigger,
  status: retentionRunStatus,
  startedAt: isoDateTime,
  finishedAt: isoDateTime.nullable(),
  rowsAnonymised: z.number().int().min(0),
  rowsArchived: z.number().int().min(0),
  classesActed: z.number().int().min(0),
  classesSkipped: z.number().int().min(0),
  classesFailed: z.number().int().min(0),
  items: z.array(retentionRunItemRow),
})

export type RetentionRunRow = z.infer<typeof retentionRunRow>

/** What `GET /retention/policies` answers: the taxonomy with this tenant's
 *  policies applied, the counsel notice, and the last run. */
export const retentionOverview = z.object({
  classes: z.array(retentionPolicyView),
  counselNotice: localizedMessage,
  /** Null until the job has run once for this tenant. */
  lastRun: retentionRunRow.nullable(),
})

export type RetentionOverview = z.infer<typeof retentionOverview>

/** One row the job has already handled — the ledger that makes the job
 *  idempotent and the archive real at the same time.
 *
 *  A row is written here once per (class, source row), under a unique index,
 *  so a second run over the same data inserts nothing and anonymises nothing:
 *  the eraser's candidate query excludes every row that already has a ledger
 *  entry. That is the whole of the idempotency guarantee, and it lives in the
 *  database rather than in the job's control flow.
 *
 *  It is also the archive. For `action: 'archive'` the row carries `snapshot`
 *  — the whole source row as it was before anonymisation — which is what makes
 *  `archive` honestly different from `anonymise` rather than a second word for
 *  it. For `action: 'anonymise'` the snapshot is null by design: the point of
 *  anonymising is that the details are gone, so keeping a copy would undo it.
 *
 *  Returned by no route today. Its open questions — whether the archive should
 *  live off-box, and how long the archive itself is kept — are in
 *  `docs/gov-access/pdpl-retention.md`. */
export const retentionErasureRow = appRow({
  dataClass: dataClassId,
  sourceTable: nonEmpty.max(64),
  sourceId: ulid,
  action: retentionAction,
  erasedAt: isoDateTime,
  /** Present only for `archive`. See above. */
  snapshot: z.record(z.unknown()).nullable(),
})

export type RetentionErasureRow = z.infer<typeof retentionErasureRow>
