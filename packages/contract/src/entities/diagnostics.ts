/** The Diagnostic Report's write path (D-DiagnosticReport) — the bodies of
 *  `POST /job-cards/:id/diagnostic-{stages,findings,parts,labour,copies}`.
 *
 *  The report reads five collections — the routing chain (`diag_stages`),
 *  findings, parts, labour and the copies sent out — and until these existed
 *  nothing in the product could write one: the tables were filled by the seed
 *  alone. 0174 linked every row to its job card and said a write path "must
 *  send `jobCardId`"; these bodies are that path.
 *
 *  Three rules hold for every body:
 *
 *  - **The job card is the URL's, never the body's.** Each route is nested
 *    under `/job-cards/:id`, and the server reads the card under the caller's
 *    own row-level security before it writes: a card the caller cannot see is
 *    a 404 there, rather than a row linked to another tenant's job.
 *  - **English is required, Arabic is optional.** `label`, `finding`,
 *    `description`, `task` and `recipient` are `nonEmpty`; their `…Ar` twins are
 *    optional, so a finding can be recorded before anyone translates it. The
 *    screen falls back to the English, as it does for the seeded rows.
 *  - **Money is integer halalas**, the unit every money column holds
 *    (`halalas`). The screen converts riyals to halalas on the way out.
 *
 *  Not a generic collection create: the generic router's `c` letter is a
 *  module-wide grant that technicians do not hold on `jobcards`, and these
 *  routes are the ones a technician's `jobcards:e` reaches — the reason
 *  `inspectionFindingCreateBody` is its own body (`entities/inspection.ts`).
 */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'

/** How urgent a finding is, on the ladder the report tints. */
export const DIAGNOSTIC_SEVERITIES = ['critical', 'due', 'advisory'] as const
export const diagnosticSeverity = z.enum(DIAGNOSTIC_SEVERITIES)
export type DiagnosticSeverity = z.infer<typeof diagnosticSeverity>

/** Whether a part comes off the shelf or has to be ordered. */
export const DIAGNOSTIC_STOCK = ['in', 'order'] as const
export const diagnosticStock = z.enum(DIAGNOSTIC_STOCK)
export type DiagnosticStock = z.infer<typeof diagnosticStock>

/** Whether a copy of the report was saved to a desk or sent on to a person. */
export const DIAGNOSTIC_COPY_STATES = ['saved', 'sent'] as const
export const diagnosticCopyState = z.enum(DIAGNOSTIC_COPY_STATES)
export type DiagnosticCopyState = z.infer<typeof diagnosticCopyState>

/** SAR 10,000,000 — the most one part's unit price or one hour of labour may
 *  cost. The bare `halalas` primitive allows `Number.MAX_SAFE_INTEGER`, and at
 *  that height one otherwise-valid line (`qty`/`hours` reach 10,000) makes
 *  `SUM(qty * price_halalas)` exceed PostgreSQL's bigint, so a single write
 *  would leave every aggregate over the table erroring. */
export const DIAGNOSTIC_UNIT_HALALAS_MAX = 1_000_000_000

/** One link of the routing chain: which desk held the report, who holds it
 *  and what they did with it. The desk's key (`stageKey`) and the time are
 *  the server's to write — the key from the label, the time from its own
 *  clock — so neither can disagree with the row beside it. */
export const diagnosticStageCreateBody = z.object({
  role: nonEmpty.max(32),
  label: nonEmpty.max(160),
  labelAr: z.string().max(160).optional(),
  ownerName: z.string().max(200).optional(),
  ownerNameAr: z.string().max(200).optional(),
  action: z.string().max(160).optional(),
  actionAr: z.string().max(160).optional(),
  adds: z.string().max(2000).optional(),
  addsAr: z.string().max(2000).optional(),
})
export type DiagnosticStageCreateBody = z.infer<typeof diagnosticStageCreateBody>

/** A fault or wear item found on the car. `dtc` is the code the scan tool
 *  reported, when it reported one — absent for a finding made by eye. */
export const diagnosticFindingCreateBody = z.object({
  dtc: z.string().trim().max(16).optional(),
  finding: nonEmpty.max(300),
  findingAr: z.string().max(300).optional(),
  system: z.string().max(64).optional(),
  systemAr: z.string().max(64).optional(),
  severity: diagnosticSeverity.default('advisory'),
  /** What the finding rests on, in a word (`photo`, `freeze`, `reading`). */
  evidence: z.string().trim().max(32).optional(),
})
export type DiagnosticFindingCreateBody = z.infer<typeof diagnosticFindingCreateBody>

/** A part the repair needs, with its quantity and unit price. */
export const diagnosticPartCreateBody = z.object({
  partSku: nonEmpty.max(64),
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  qty: z.number().positive().max(10_000).default(1),
  priceHalalas: halalas.max(DIAGNOSTIC_UNIT_HALALAS_MAX).default(0),
  stock: diagnosticStock.default('in'),
  /** How long an ordered part takes, in a word (`2 days`). */
  eta: z.string().trim().max(32).optional(),
})
export type DiagnosticPartCreateBody = z.infer<typeof diagnosticPartCreateBody>

/** A labour line: the task and the time it takes at an hourly rate. */
export const diagnosticLabourCreateBody = z.object({
  task: nonEmpty.max(300),
  taskAr: z.string().max(300).optional(),
  hours: z.number().positive().max(10_000),
  rateHalalas: halalas.max(DIAGNOSTIC_UNIT_HALALAS_MAX).default(0),
})
export type DiagnosticLabourCreateBody = z.infer<typeof diagnosticLabourCreateBody>

/** A desk or person that holds a copy of the report. The time is the server's. */
export const diagnosticCopyCreateBody = z.object({
  recipient: nonEmpty.max(120),
  recipientAr: z.string().max(120).optional(),
  state: diagnosticCopyState.default('saved'),
})
export type DiagnosticCopyCreateBody = z.infer<typeof diagnosticCopyCreateBody>
