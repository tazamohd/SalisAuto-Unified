/** ZATCA administration, read side — the shapes `GET /zatca/status` and
 *  `GET /zatca/submissions` (`server/src/routes/zatca.ts`) answer with.
 *
 *  Read-only on purpose. These are the two answers a settings screen may
 *  present (register row G-06): the deployment's ZATCA mode, the EGS unit's
 *  onboarding progress, and the submission queue. Nothing here starts,
 *  renews or retries anything; the onboarding and drain routes are not part
 *  of this file.
 *
 *  Every value set below is the one the database's CHECK constraints allow
 *  (`server/drizzle/0047_zatca_phase2.sql`) or the server's config enum
 *  (`server/src/integrations/config.ts`, `ZATCA_MODE`). No status here is a
 *  certification: `active` means the unit holds a production CSID, and a
 *  submission's `done` means the authority answered for that one document.
 */
import { z } from 'zod'
import { isoDateTime } from '../primitives'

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

/** `GET /zatca/status`. `queue` counts submissions per status; a status with
 *  no rows is absent rather than zero. */
export const zatcaStatusView = z.object({
  mode: zatcaDeploymentMode,
  configured: z.boolean(),
  missing: z.array(z.string()),
  unit: zatcaUnitView.nullable(),
  /* `partialRecord`, not `record`: zod 4 reads an enum-keyed record as
   * exhaustive, and the whole point here is that a status with no rows is
   * absent rather than zero. */
  queue: z.partialRecord(zatcaSubmissionStatus, z.number().int().nonnegative()),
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

export const zatcaSubmissionsView = z.object({ rows: z.array(zatcaSubmissionView) })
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
