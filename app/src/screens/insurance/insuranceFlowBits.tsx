import type { ReactNode } from 'react'
import {
  INSURANCE_FLOW_MESSAGES,
  rules,
  type InsuranceFlowMessageKey,
  type InsuranceSla,
  type InsurerReviewState,
  type ValidationState,
} from '@contract'
import { RepositoryError } from '@/data/repository'
import { BiLabel } from '@/components/ui/BiLabel'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { formatDualDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Shared pieces of the insurance payer flow screens I1–I4. The error text,
 *  the read-error state and the sentence template come from the Parts flow
 *  (`screens/parts/partsFlowBits`) and are imported where used, not copied. */

/** Shown where the build has no API: the flow is a set of server records
 *  (a claim, an insurer's decision, a remittance), so there is nothing honest
 *  to draw. */
export function InsuranceFlowUnavailable() {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-2" data-testid="insurance-flow-unavailable">
      <h2 className="m-0 font-display text-xl font-bold text-heading">{t('The insurance flow needs the server')}</h2>
      <p className="m-0 text-sm text-muted">
        {t('This build is not connected to a SALIS AUTO server, so no insurance claim can be read or changed here.')}
      </p>
    </Card>
  )
}

/** The contract's wording for a refusal, in the session's language. Used where
 *  the screen knows the rule (an unreachable deductible) without a server
 *  answer in hand. */
export function useInsuranceMessage(): (key: InsuranceFlowMessageKey) => string {
  const { rtl } = usePreferences()
  return (key) => (rtl ? INSURANCE_FLOW_MESSAGES[key].ar : INSURANCE_FLOW_MESSAGES[key].en)
}

/** A two-language message from the contract or the server, in the session's
 *  language. */
export function useLocalized(): (message: { en: string; ar: string }) => string {
  const { rtl } = usePreferences()
  return (message) => (rtl ? message.ar : message.en)
}

const REVIEW_STATE: Record<InsurerReviewState, { variant: StatusVariant; label: string; icon?: string }> = {
  draft: { variant: 'neutral', label: 'Draft' },
  awaiting_review: { variant: 'attention', label: 'Awaiting your decision', icon: 'Clock' },
  awaiting_surveyor: { variant: 'neutral', label: 'Awaiting surveyor' },
  revision_requested: { variant: 'attention', label: 'Revision requested', icon: 'RotateCcw' },
  authorized: { variant: 'final', label: 'Approved', icon: 'CircleCheck' },
  rejected: { variant: 'attention', label: 'Rejected', icon: 'XCircle' },
  in_repair: { variant: 'positive', label: 'In repair' },
  closed: { variant: 'neutral', label: 'Closed' },
}

/** Where a claim stands: the chip carries the colour role and the words, never
 *  the colour alone. */
export function ReviewStateChip({ state }: { state: InsurerReviewState }) {
  const { t } = usePreferences()
  const entry = REVIEW_STATE[state]
  return (
    <StatusChip variant={entry.variant} icon={entry.icon ? <Icon name={entry.icon} size={12} /> : undefined}>
      {t(entry.label)}
    </StatusChip>
  )
}

/** The insurer's 24 h clock: whole hours left, or breached. Nothing when the
 *  claim has not been submitted. */
export function SlaChip({ sla }: { sla: InsuranceSla }) {
  const { t } = usePreferences()
  if (sla.submittedAt === null || sla.hoursLeft === null) return null
  if (sla.breached) {
    return (
      <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
        {t('SLA breached')}
      </StatusChip>
    )
  }
  return (
    <StatusChip variant="attention" icon={<Icon name="Clock" size={12} />}>
      <span dir="ltr" className="font-mono">{sla.hoursLeft}</span>
      {t('h left')}
    </StatusChip>
  )
}

/** A validation check of the insurer's review. `unverified` is what a check
 *  behind an unconfigured port says; it is never drawn as passed. */
export function ValidationChip({ state, ok, warn, unverified }: { state: ValidationState; ok: string; warn: string; unverified: string }) {
  const { t } = usePreferences()
  if (state === 'ok') {
    return (
      <StatusChip variant="positive" icon={<Icon name="Check" size={12} />}>
        {t(ok)}
      </StatusChip>
    )
  }
  if (state === 'warn') {
    return (
      <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
        {t(warn)}
      </StatusChip>
    )
  }
  return (
    <StatusChip variant="neutral" icon={<Icon name="HelpCircle" size={12} />}>
      {t(unverified)}
    </StatusChip>
  )
}

/** A moment in both calendars, the Hijri line from the Umm al-Qura formatter,
 *  with the Riyadh time beneath. */
export function Stamp({ at, className }: { at: string | null; className?: string }) {
  if (!at) return null
  const pair = formatDualDate(at)
  if (!pair) return null
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh', hour12: false }).format(new Date(at))
  return (
    <span className={className}>
      <span lang="ar" className="block text-xs text-body">{pair.hijri}</span>
      <span lang="en" dir="ltr" className="block text-xs text-muted">{pair.gregorian} · {time}</span>
    </span>
  )
}

/** The two invoices an insurance release raises, from the contract's own rule
 *  (`insuranceInvoiceSplit`, the function the server runs): the insurer's B2B
 *  invoice with the deductible's net as a discount, and the policyholder's
 *  deductible as a separate B2C invoice. Subtotal, VAT 15% and total are never
 *  typed. A deductible that cannot be invoiced to the halala says so. */
export function InvoiceSplit({
  approvedAmounts,
  deductibleHalalas,
  decided,
}: {
  approvedAmounts: readonly number[]
  deductibleHalalas: number
  /** Once the claim is decided the server's figures are shown as given and
   *  nothing is recomputed in the browser. */
  decided?: { approvedSubtotalHalalas: number; approvedVatHalalas: number; approvedTotalHalalas: number; deductibleHalalas: number; insurerPaysHalalas: number }
}) {
  const { t } = usePreferences()
  const message = useInsuranceMessage()
  const split = rules.insuranceInvoiceSplit(
    approvedAmounts.map((unitPriceHalalas) => ({ qty: 1, unitPriceHalalas })),
    deductibleHalalas,
  )
  if (decided) {
    return (
      <div className="grid gap-3 md:grid-cols-2" data-testid="invoice-split">
        <section aria-label={t('Insurer invoice (B2B)')} className="flex min-w-0 flex-col gap-2" data-testid="invoice-b2b">
          <BiLabel label="Insurer invoice (B2B)" size="md" />
          <dl className="m-0">
            <FactRow label="Approved subtotal"><Money halalas={decided.approvedSubtotalHalalas} /></FactRow>
            <FactRow label="VAT 15%"><Money halalas={decided.approvedVatHalalas} /></FactRow>
            <FactRow label="Insurer pays"><Money halalas={decided.insurerPaysHalalas} className="font-bold text-heading" /></FactRow>
          </dl>
        </section>
        <section aria-label={t('Deductible invoice (B2C)')} className="flex min-w-0 flex-col gap-2" data-testid="invoice-b2c">
          <BiLabel label="Deductible invoice (B2C)" size="md" />
          {decided.deductibleHalalas > 0 ? (
            <>
              <dl className="m-0">
                <FactRow label="Deductible (paid by the policyholder)">
                  <Money halalas={decided.deductibleHalalas} className="font-bold text-heading" />
                </FactRow>
              </dl>
              <p className="m-0 text-xs text-muted">{t('Incl. VAT 15%')}</p>
            </>
          ) : (
            <p className="m-0 text-sm text-muted">{t('No deductible: the policyholder is not invoiced.')}</p>
          )}
        </section>
      </div>
    )
  }
  if (split === null) {
    return (
      <p role="alert" className="m-0 flex items-start gap-2 text-sm text-orange-ink">
        <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
        {message('deductibleNotInvoiceable')}
      </p>
    )
  }
  return (
    <div className="grid gap-3 md:grid-cols-2" data-testid="invoice-split">
      <section aria-label={t('Insurer invoice (B2B)')} className="flex min-w-0 flex-col gap-2" data-testid="invoice-b2b">
        <BiLabel label="Insurer invoice (B2B)" size="md" />
        {split.insurer ? (
          <MoneySummary
            lines={[]}
            serverTotals={{
              subtotalHalalas: split.insurer.subtotalHalalas,
              vatHalalas: split.insurer.vatHalalas,
              totalHalalas: split.insurer.totalHalalas,
            }}
          />
        ) : (
          <p className="m-0 text-sm text-muted">{t('Nothing is left for the insurer to pay.')}</p>
        )}
      </section>
      <section aria-label={t('Deductible invoice (B2C)')} className="flex min-w-0 flex-col gap-2" data-testid="invoice-b2c">
        <BiLabel label="Deductible invoice (B2C)" size="md" />
        {split.customer ? (
          <MoneySummary
            lines={[]}
            serverTotals={{
              subtotalHalalas: split.customer.subtotalHalalas,
              vatHalalas: split.customer.vatHalalas,
              totalHalalas: split.customer.totalHalalas,
            }}
          />
        ) : (
          <p className="m-0 text-sm text-muted">{t('No deductible: the policyholder is not invoiced.')}</p>
        )}
      </section>
    </div>
  )
}

/** A labelled row of a definition list: label at the start, value at the end. */
export function FactRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-2 last:border-b-0">
      <dt className="m-0"><BiLabel label={label} size="sm" /></dt>
      <dd className="m-0 min-w-0 text-sm text-body">{children}</dd>
    </div>
  )
}

/** The claim's photo evidence, from the lines' `photoMediaIds`. Each thumbnail
 *  is fetched through the authenticated media route (the insurer's own claim
 *  route on I2, where an assessor holds no `jobcards:v`; the inspection route on I1); one that cannot be read
 *  shows a labelled placeholder rather than a broken image. */
export function ClaimPhotos({ mediaIds, insurerClaimId }: { mediaIds: readonly string[]; insurerClaimId?: string }) {
  const { t } = usePreferences()
  const unique = [...new Set(mediaIds)]
  return (
    <Card padded className="flex flex-col gap-3" data-testid="claim-photos">
      <h2 className="m-0"><BiLabel label="Photo evidence" size="lg" /></h2>
      {unique.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No photos attached to these lines yet.')}</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {unique.map((id, index) => (
            <li key={id}>
              <ClaimPhoto id={id} label={`${t('Photo')} ${index + 1}`} insurerClaimId={insurerClaimId} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ClaimPhoto({ id, label, insurerClaimId }: { id: string; label: string; insurerClaimId?: string }) {
  const { t } = usePreferences()
  const { src, error } = useAuthenticatedMediaUrl(
    insurerClaimId ? `portal/insurer/claims/${insurerClaimId}/photos/${id}` : `inspection-media/${id}/file`,
  )
  return (
    <div className="flex aspect-square min-h-11 items-center justify-center overflow-hidden rounded-lg border border-border bg-inset">
      {src ? (
        <img src={src} alt={label} className="h-full w-full object-cover" />
      ) : (
        <span className="flex flex-col items-center gap-1 p-1 text-center text-xs text-muted">
          <Icon name="Image" size={16} />
          {error ? t('Photo unavailable') : t('Loading')}
        </span>
      )}
    </div>
  )
}

/** A read that the server has answered (404, 403, 422) is final: retrying it
 *  only keeps the skeleton on screen for the whole back-off. Only a failure
 *  with no answer (network, 5xx) is tried again, and then once. */
export const retryUnlessAnswered = (failures: number, error: unknown): boolean =>
  failures < 1 && !(error instanceof RepositoryError && error.status !== undefined && error.status >= 400 && error.status < 500)
