/** The payer strategy (PLAN §2): one implementation per payer type, chosen
 *  by the job card's `payer_type`. Job core asks the strategy what the payer
 *  adds to the start-of-work and release checks, what happens with extra work,
 *  whether a version may approve itself, and which invoices release produces.
 *
 *  Only `retail` ships here. Fleet and insurance register their own strategy
 *  through `registerPayerStrategy` from their own modules, so adding one never
 *  touches job core. A job whose payer has no strategy registered cannot be
 *  released: the release gate reports that as a failing check rather than
 *  guessing the payer's rules. */
import type { EstimateVersion, EstimateVersionLineInput, GateCheck, InvoiceDraft, PayerType } from '@salis/contract'
import type { jobCards } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'

export type JobRow = typeof jobCards.$inferSelect

export interface PayerContext {
  tx: Tx
  principal: Principal
  job: JobRow
  meta: Partial<RequestMeta>
}

export interface ExtraWorkInput {
  estimateId: string
  lines: readonly EstimateVersionLineInput[]
  note?: string | null
}

export interface PayerStrategy {
  readonly payerType: PayerType
  /** Checks the payer adds before repair may start. */
  canStartWork(ctx: PayerContext): Promise<GateCheck[]>
  /** Checks the payer adds to the release gate (a fleet hold, an insurer's
   *  authorisation…). The core checks — lines decided, QC 6/6, parts — are
   *  job core's own and always run. */
  releaseChecks(ctx: PayerContext): Promise<GateCheck[]>
  /** Extra work found during repair. Always a supplementary version that needs
   *  a new decision from this payer, whatever its amount. */
  onExtraWork(ctx: PayerContext, input: ExtraWorkInput): Promise<EstimateVersion>
  /** The invoices release produces (fleet: one B2B; insurance: B2B to the
   *  insurer plus a B2C deductible). Drafts only: issuing them is billing's. */
  invoicesOnRelease(ctx: PayerContext): Promise<InvoiceDraft[]>
  /** The payer's auto-approval limit (incl. VAT) and the user an
   *  auto-approval is recorded against, or null when this payer sets none.
   *  Whether a version approves itself is the contract's `shouldAutoApprove`,
   *  never the strategy's: a supplement never does, whatever the limit. */
  autoApproval(ctx: PayerContext): Promise<{ userId: string; limitHalalas: number | null } | null>
}

const registry = new Map<PayerType, PayerStrategy>()

export function registerPayerStrategy(strategy: PayerStrategy): void {
  registry.set(strategy.payerType, strategy)
}

/** For tests that plug a strategy in and must leave the registry as found. */
export function unregisterPayerStrategy(payerType: PayerType): void {
  registry.delete(payerType)
}

export function payerStrategyFor(payerType: string): PayerStrategy | null {
  return registry.get(payerType as PayerType) ?? null
}
