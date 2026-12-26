/** The CSID handshake for one organization, as a batch: key and CSR →
 *  compliance CSID → compliance checks → production CSID.
 *
 *  The API (`routes/zatca.ts`) exposes these same four steps as four
 *  endpoints, because the OTP is a human step and an administrator walks
 *  through them in the settings screen. This is the same walk for an operator
 *  running it from a terminal against a Fatoora environment — the same rules
 *  (`zatca.service.ts`), the same sealing (`../../zatca/keys.ts`), the same
 *  audit rows, and the same transaction discipline: a step reads its state in
 *  one transaction, calls Fatoora with **none** open, and writes the answer
 *  in a second.
 *
 *  It exists because the ZATCA sandbox is reachable only by the owner, so
 *  the path has to be runnable, repeatable and reviewable without being in
 *  the repository. `scripts/zatca-sandbox.ts` is its command line.
 *
 *  SECRETS. The OTP is used once and stored nowhere. The CSID token and
 *  secret are sealed into the unit row; nothing here returns them, logs them,
 *  or puts them in an audit payload.
 *
 *  WHAT IT DOES NOT DO. It does not create a seller identity: the VAT and CR
 *  numbers a CSR certifies come from the organization's own record
 *  (Settings → Organization), and `generateKeyAndCsr` refuses while either
 *  is missing or malformed. It does not submit the organization's invoices,
 *  and it does not touch the hash chain. */
import type { Database } from '../../db/client'
import { withTenant, type Principal } from '../../db/tenant'
import { conflict } from '../../http/errors'
import { ZatcaService, type EgsUnitRow } from '../../zatca/service'
import * as service from './zatca.service'
import type { AuditMeta, ComplianceCheckResult, CsrInput } from './zatca.service'

/** The four steps, in the order the authority requires them. */
export type OnboardingStep = 'csr' | 'compliance_csid' | 'compliance_checks' | 'production_csid'

export interface OnboardingStepResult {
  step: OnboardingStep
  /** False when the step ran and the answer was "no" (failed checks). */
  ok: boolean
  /** The unit's status after the step. */
  status: string
  /** A short, secret-free note: a disposition message, a count, a serial. */
  detail?: string
}

export interface CsidOnboardingReport {
  /** True only when all four steps ran and the unit is `active`. */
  completed: boolean
  steps: OnboardingStepResult[]
  unit: ReturnType<typeof service.presentUnit> | null
  compliance: { passed: boolean; results: ComplianceCheckResult[] } | null
}

export interface CsidOnboardingDeps {
  db: Database
  zatca: ZatcaService
  /** The organization being onboarded. Every transaction runs under it, so
   *  row-level security confines the whole walk to that one tenant. */
  principal: Principal
}

export interface CsidOnboardingInput {
  /** The EGS details and the branch's national address. The seller identity
   *  is not here: it is the organization's own record. */
  csr: CsrInput
  /** The Fatoora portal OTP. Used once, stored nowhere. */
  otp: string
}

/**
 * Runs the handshake for one organization.
 *
 * Each step is: read the unit in a transaction → call Fatoora with no
 * transaction open → write the answer in a second transaction, and only if
 * the unit has not moved meanwhile. A step that fails leaves the unit where
 * it was, so the operator can see how far the walk got in
 * `GET /zatca/status` and start again.
 */
export async function runCsidOnboarding(
  deps: CsidOnboardingDeps,
  input: CsidOnboardingInput,
  /* The default is `job`: this walk is not a request, and the audit log must
   * not record it as one. */
  meta: AuditMeta = { source: 'job' },
): Promise<CsidOnboardingReport> {
  const { db, zatca, principal } = deps
  const { kek, client } = zatca.require()
  const environment = zatca.environment
  const steps: OnboardingStepResult[] = []

  /* 1 — the key and the CSR. Nothing is asked of Fatoora yet, so this step
   * cannot fail on the network. */
  const csr = await withTenant(db, principal, (tx) =>
    service.generateKeyAndCsr(tx, principal, input.csr, kek, environment, meta),
  )
  steps.push({ step: 'csr', ok: true, status: csr.unit.status })

  /* The steps below read "the organization's live unit". If another run or an
   * administrator generated a new CSR meanwhile, that is a different unit with
   * a different key, and this run's OTP must not be spent on it. The version
   * checks cannot see it: they compare the new unit with itself. */
  const own = (unit: EgsUnitRow): EgsUnitRow => {
    if (unit.id !== csr.unit.id) {
      throw conflict('Another onboarding replaced this EGS unit. Nothing more was sent to ZATCA for this run; start again.')
    }
    return unit
  }

  /* 2 — the compliance CSID: the CSR plus the portal's OTP. */
  const unitForCsid = await withTenant(db, principal, async (tx) =>
    own(await service.unitForComplianceCsid(tx)),
  )
  const csid = await service.requestComplianceCsid(client, unitForCsid, input.otp)
  const withCsid = await withTenant(db, principal, (tx) =>
    service.recordComplianceCsid(tx, principal, unitForCsid, csid, kek, meta),
  )
  steps.push({
    step: 'compliance_csid',
    ok: true,
    status: withCsid.unit.status,
    detail: withCsid.dispositionMessage ?? undefined,
  })

  /* 3 — the compliance checks: a signed sample invoice, credit note and
   * debit note for each profile the CSR's invoice-type flag enables. */
  const unitForChecks = await withTenant(db, principal, async (tx) =>
    own(await service.unitForComplianceChecks(tx)),
  )
  const checks = await service.runComplianceChecks(zatca, client, unitForChecks)
  const withChecks = await withTenant(db, principal, (tx) =>
    service.recordComplianceChecks(tx, principal, unitForChecks, checks.passed, checks.results, meta),
  )
  const accepted = checks.results.filter((r) => r.outcome === 'accepted').length
  steps.push({
    step: 'compliance_checks',
    ok: checks.passed,
    status: withChecks.unit.status,
    detail: `${accepted}/${checks.results.length} accepted`,
  })

  /* A failed check leaves the unit at `compliance_issued`, and the
   * production CSID is refused: asking for it would be asking the authority
   * to certify a unit whose own samples did not pass. */
  if (!checks.passed) {
    return {
      completed: false,
      steps,
      unit: withChecks.unit,
      compliance: { passed: false, results: checks.results },
    }
  }

  /* 4 — the production CSID: the compliance request id buys it, and the
   * unit becomes `active` and signs from now on. */
  const unitForProduction = await withTenant(db, principal, async (tx) =>
    own(await service.unitForProductionCsid(tx)),
  )
  const production = await service.requestProductionCsid(zatca, client, unitForProduction)
  const active = await withTenant(db, principal, (tx) =>
    service.recordProductionCsid(
      tx,
      principal,
      unitForProduction,
      production.csid,
      production.facts,
      kek,
      meta,
    ),
  )
  steps.push({
    step: 'production_csid',
    ok: true,
    status: active.unit.status,
    detail: `certificate ${production.facts.serialNumber}`,
  })
  return {
    completed: true,
    steps,
    unit: active.unit,
    compliance: { passed: true, results: checks.results },
  }
}
