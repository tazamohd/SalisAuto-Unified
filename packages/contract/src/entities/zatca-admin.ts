/** ZATCA administration, read side — the shapes `GET /zatca/status` and
 *  `GET /zatca/submissions` (`server/src/routes/zatca.ts`) answer with.
 *
 *  The two read answers a settings screen presents (register row G-06): the
 *  deployment's ZATCA mode, the EGS unit's onboarding progress, the seller
 *  identity the organization records, and the submission queue — plus the
 *  request bodies of the onboarding steps the settings screen drives
 *  (`zatcaCsrRequest`, `zatcaOtpRequest`). The drain is not part of this
 *  file.
 *
 *  Every value set below is the one the database's CHECK constraints allow
 *  (`server/drizzle/0047_zatca_phase2.sql`) or the server's config enum
 *  (`server/src/integrations/config.ts`, `ZATCA_MODE`). No status here is a
 *  certification: `active` means the unit holds a production CSID, and a
 *  submission's `done` means the authority answered for that one document.
 */
import { z } from 'zod'
import { isoDateTime, normalizeCrNumber, normalizeVatNumber } from '../primitives'

/** `ZATCA_MODE` — `off` means this deployment submits nothing. */
export const zatcaDeploymentMode = z.enum(['off', 'mock', 'sandbox', 'simulation', 'production'])
export type ZatcaDeploymentMode = z.infer<typeof zatcaDeploymentMode>

/** The EGS unit's onboarding progress, in order; `revoked` retires it. */
export const zatcaUnitStatus = z.enum(['csr_generated', 'compliance_issued', 'compliance_checked', 'active', 'revoked'])
export type ZatcaUnitStatus = z.infer<typeof zatcaUnitStatus>

/** Onboarding goes one step at a time, and a unit can be revoked from any of
 *  them. Failed compliance checks leave it at `compliance_issued`. A revoked
 *  unit never comes back: onboarding again creates a new one with a new key. */
export const ZATCA_UNIT_STATUS_TRANSITIONS: Readonly<Record<ZatcaUnitStatus, readonly ZatcaUnitStatus[]>> = {
  csr_generated: ['compliance_issued', 'revoked'],
  compliance_issued: ['compliance_checked', 'revoked'],
  compliance_checked: ['active', 'revoked'],
  active: ['revoked'],
  revoked: [],
}

/** The Fatoora environment the unit was onboarded against. */
export const zatcaEnvironment = z.enum(['mock', 'sandbox', 'simulation', 'production'])
export type ZatcaEnvironment = z.infer<typeof zatcaEnvironment>

export const zatcaSubmissionStatus = z.enum(['pending', 'done', 'rejected'])
export type ZatcaSubmissionStatus = z.infer<typeof zatcaSubmissionStatus>

/** The authority's answer settles a submission for good. A failure to reach it
 *  is not an answer: the submission stays `pending` and is retried. */
export const ZATCA_SUBMISSION_STATUS_TRANSITIONS: Readonly<Record<ZatcaSubmissionStatus, readonly ZatcaSubmissionStatus[]>> = {
  pending: ['done', 'rejected'],
  done: [],
  rejected: [],
}

export const zatcaSubmissionMode = z.enum(['clearance', 'reporting'])
export type ZatcaSubmissionMode = z.infer<typeof zatcaSubmissionMode>

export const zatcaSubmissionDocumentType = z.enum(['invoice', 'credit_note'])
export type ZatcaSubmissionDocumentType = z.infer<typeof zatcaSubmissionDocumentType>

/** The seller as the unit records it; it is what a signed document carries. */
export const zatcaUnitSeller = z.object({
  name: z.string(),
  vatNumber: z.string(),
  crNumber: z.string(),
  address: z.object({
    street: z.string(),
    buildingNumber: z.string(),
    district: z.string(),
    city: z.string(),
    postalCode: z.string(),
    country: z.string(),
    additionalNumber: z.string().nullable(),
  }),
})
export type ZatcaUnitSeller = z.infer<typeof zatcaUnitSeller>

/** The last compliance-check run, as stored on the unit. */
export const zatcaComplianceChecks = z.object({
  passed: z.boolean(),
  at: isoDateTime,
  results: z.array(
    z.object({
      sample: z.string(),
      outcome: z.string(),
      status: z.string(),
      warnings: z.array(z.string()),
      errors: z.array(z.string()),
    }),
  ),
})
export type ZatcaComplianceChecks = z.infer<typeof zatcaComplianceChecks>

/** A unit as the API shows it: never a sealed secret, a token or the key. */
export const zatcaUnitView = z.object({
  id: z.string(),
  status: zatcaUnitStatus,
  environment: zatcaEnvironment,
  commonName: z.string(),
  egsSerialNumber: z.string(),
  invoiceType: z.string(),
  seller: zatcaUnitSeller,
  complianceRequestId: z.string().nullable(),
  complianceChecks: zatcaComplianceChecks.nullable(),
  hasComplianceCsid: z.boolean(),
  hasProductionCsid: z.boolean(),
  certificate: z
    .object({ issuer: z.string(), serialNumber: z.string(), expiresAt: isoDateTime })
    .nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  version: z.number().int(),
})
export type ZatcaUnitView = z.infer<typeof zatcaUnitView>

/** VAT registration numbers that are published samples or this repository's
 *  own demo data, never a real taxpayer's registration:
 *
 *   - `300000000000003` — the seller VAT number in ZATCA's e-invoicing SDK
 *     samples and developer-portal examples;
 *   - `399999999900003` — the VAT number ZATCA's SDK and sandbox samples use
 *     for the EGS (also the UAT tenant's in `server/scripts/uat-tenant.ts`);
 *   - `300123456700003` — the demo organization's in `server/scripts/seed.ts`.
 *
 *  A certificate issued for one of these would certify a registration the
 *  organization does not hold, so the onboarding refuses them against the
 *  `simulation` and `production` environments, and the settings screen names
 *  them as stand-ins wherever they are found on an organization's record. */
export const ZATCA_TEST_VAT_NUMBERS: readonly string[] = ['300000000000003', '399999999900003', '300123456700003']

/** CR numbers that are placeholders and never a commercial registration.
 *  `0000000000` has the ten digits the CR shape asks for, so a workshop's
 *  record could carry it all the way onto a certificate request. This list
 *  holds that one number: what a real CR number looks like beyond ten digits
 *  is not settled by the repository's documents, so no other rule is made. */
export const ZATCA_TEST_CR_NUMBERS: readonly string[] = ['0000000000']

/** Why an organization's recorded seller identity cannot be put on a CSR. */
export const zatcaSellerProblem = z.enum([
  'vat_missing',
  'vat_invalid',
  'vat_test_number',
  'cr_missing',
  'cr_invalid',
  'cr_test_number',
])
export type ZatcaSellerProblem = z.infer<typeof zatcaSellerProblem>

/** Checks the organization's own VAT and CR numbers — the ones a CSR, every
 *  signed document and every QR code carry. Pure: the same answer on the
 *  server, which refuses on it, and on the screen, which explains it.
 *
 *  These are recorded values about to be signed as they stand, so each must
 *  already be in its stored form: one that only passes once normalised is
 *  still invalid here. */
export function zatcaSellerProblems(org: { vatNumber: string | null; crNumber: string | null }): ZatcaSellerProblem[] {
  const problems: ZatcaSellerProblem[] = []
  if (!org.vatNumber) problems.push('vat_missing')
  else if (normalizeVatNumber(org.vatNumber) !== org.vatNumber) problems.push('vat_invalid')
  else if (ZATCA_TEST_VAT_NUMBERS.includes(org.vatNumber)) problems.push('vat_test_number')
  if (!org.crNumber) problems.push('cr_missing')
  else if (normalizeCrNumber(org.crNumber) !== org.crNumber) problems.push('cr_invalid')
  else if (ZATCA_TEST_CR_NUMBERS.includes(org.crNumber)) problems.push('cr_test_number')
  return problems
}

/** The problems that stop a CSR against `mode`. A stand-in number is
 *  tolerated only by the local mock and the developer sandbox, whose
 *  certificates certify nothing; every other problem blocks everywhere. */
export function zatcaBlockingSellerProblems(
  problems: readonly ZatcaSellerProblem[],
  mode: ZatcaDeploymentMode,
): ZatcaSellerProblem[] {
  const standInsAllowed = mode === 'mock' || mode === 'sandbox'
  return problems.filter((p) => !(standInsAllowed && (p === 'vat_test_number' || p === 'cr_test_number')))
}

/** The organization's recorded seller identity as `GET /zatca/status` reports
 *  it, with what stops it from going on a CSR. */
export const zatcaSellerIdentity = z.object({
  name: z.string(),
  vatNumber: z.string().nullable(),
  crNumber: z.string().nullable(),
  problems: z.array(zatcaSellerProblem),
})
export type ZatcaSellerIdentity = z.infer<typeof zatcaSellerIdentity>

/** `POST /zatca/onboarding/csr`. The seller's VAT number, CR number and name
 *  are the organization's own (Settings → Organization); `seller.name` may
 *  give the registered legal name where the organization's display name is a
 *  trade name, and `seller.vatNumber` / `seller.crNumber`, when sent, must
 *  equal the recorded ones. The national address is the branch's and is not
 *  recorded on the organization, so it is sent here. */
export const zatcaCsrRequest = z.object({
  commonName: z.string().trim().min(1).max(200),
  organizationalUnit: z.string().trim().min(1).max(200),
  egsSerialNumber: z
    .string()
    .regex(/^1-[^|]+\|2-[^|]+\|3-[^|]+$/, 'expected "1-<solution>|2-<model>|3-<serial>"')
    .max(200),
  location: z.string().trim().min(1).max(200),
  industry: z.string().trim().min(1).max(200).default('Automotive'),
  invoiceType: z.string().regex(/^[01]{4}$/).default('1100'),
  seller: z.object({
    name: z.string().trim().min(1).max(200).optional(),
    vatNumber: z.string().optional(),
    crNumber: z.string().optional(),
    address: z.object({
      street: z.string().trim().min(1).max(200),
      buildingNumber: z.string().regex(/^\d{4}$/, 'a building number is four digits'),
      district: z.string().trim().min(1).max(120),
      city: z.string().trim().min(1).max(120),
      postalCode: z.string().regex(/^\d{5}$/, 'a postal code is five digits'),
      additionalNumber: z.string().regex(/^\d{4}$/).nullable().optional(),
    }),
  }),
})
export type ZatcaCsrRequest = z.input<typeof zatcaCsrRequest>

/** `POST /zatca/onboarding/compliance-csid` — the one-time code the taxpayer
 *  generates on the Fatoora portal. Used once, stored nowhere. */
export const zatcaOtpRequest = z.object({ otp: z.string().regex(/^\d{6}$/, 'the Fatoora OTP is six digits') })
export type ZatcaOtpRequest = z.infer<typeof zatcaOtpRequest>

/** The warning thresholds, shared by the server's warnings
 *  (`server/src/jobs/zatca-warnings.ts`) and the E-invoicing page. They are the
 *  on-call alerts A-14 and A-15 (`docs/29_OPERATIONS_DEVOPS/ON_CALL.md`, §5). */
export const ZATCA_DEADLINE_WARNING_HOURS = 6
export const ZATCA_CERTIFICATE_WARNING_DAYS = 30

/** A deadline before this instant has under six hours left at `now`. */
export const zatcaDeadlineWarningBefore = (now: Date): Date => new Date(now.getTime() + ZATCA_DEADLINE_WARNING_HOURS * 3_600_000)

/** An expiry before this instant has under thirty days left at `now`. */
export const zatcaCertificateWarningBefore = (now: Date): Date =>
  new Date(now.getTime() + ZATCA_CERTIFICATE_WARNING_DAYS * 86_400_000)

/** Where a waiting document stands against its limit: `close` with under six
 *  hours left, `passed` from the deadline on, null before that. */
export function zatcaDeadlineStage(deadlineAt: Date, now: Date): 'close' | 'passed' | null {
  if (deadlineAt.getTime() <= now.getTime()) return 'passed'
  return deadlineAt.getTime() < zatcaDeadlineWarningBefore(now).getTime() ? 'close' : null
}

/** The waiting documents near or past their limit, for the whole queue. */
export const zatcaDeadlines = z.object({
  close: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
})
export type ZatcaDeadlines = z.infer<typeof zatcaDeadlines>

/** `GET /zatca/status`. `queue` counts submissions per status; a status with
 *  no rows is absent rather than zero. */
export const zatcaStatusView = z.object({
  mode: zatcaDeploymentMode,
  configured: z.boolean(),
  missing: z.array(z.string()),
  unit: zatcaUnitView.nullable(),
  seller: zatcaSellerIdentity,
  /* `partialRecord`, not `record`: zod 4 reads an enum-keyed record as
   * exhaustive, and the whole point here is that a status with no rows is
   * absent rather than zero. */
  queue: z.partialRecord(zatcaSubmissionStatus, z.number().int().nonnegative()),
  deadlines: zatcaDeadlines,
})
export type ZatcaStatusView = z.infer<typeof zatcaStatusView>

/** One row of `GET /zatca/submissions` (newest first, at most 200). */
export const zatcaSubmissionView = z.object({
  id: z.string(),
  documentType: zatcaSubmissionDocumentType,
  documentId: z.string(),
  mode: zatcaSubmissionMode,
  status: zatcaSubmissionStatus,
  attempts: z.number().int().nonnegative(),
  nextAttemptAt: isoDateTime,
  deadlineAt: isoDateTime,
  lastHttpStatus: z.number().int().nullable(),
  lastError: z.string().nullable(),
  response: z.unknown(),
})
export type ZatcaSubmissionView = z.infer<typeof zatcaSubmissionView>

/** `deadlines` counts the whole queue, not the rows listed: an accountant may
 *  read this answer and not `GET /zatca/status`. */
export const zatcaSubmissionsView = z.object({ rows: z.array(zatcaSubmissionView), deadlines: zatcaDeadlines })
export type ZatcaSubmissionsView = z.infer<typeof zatcaSubmissionsView>

/** The onboarding steps in the order the server enforces them, and the unit
 *  status at which each counts as complete. A revoked unit completes none. */
export const ZATCA_ONBOARDING_STEPS = [
  { step: 'csr', doneAt: 'csr_generated' },
  { step: 'compliance_csid', doneAt: 'compliance_issued' },
  { step: 'compliance_checks', doneAt: 'compliance_checked' },
  { step: 'production_csid', doneAt: 'active' },
] as const satisfies readonly { step: string; doneAt: ZatcaUnitStatus }[]

export type ZatcaOnboardingStep = (typeof ZATCA_ONBOARDING_STEPS)[number]['step']

const PROGRESS: Readonly<Record<ZatcaUnitStatus, number>> = {
  csr_generated: 1,
  compliance_issued: 2,
  compliance_checked: 3,
  active: 4,
  revoked: 0,
}

/** Whether `step` is complete for a unit at `status` (null: no unit). */
export function zatcaStepDone(status: ZatcaUnitStatus | null, step: ZatcaOnboardingStep): boolean {
  if (status === null) return false
  const index = ZATCA_ONBOARDING_STEPS.findIndex((s) => s.step === step)
  return PROGRESS[status] > index
}
