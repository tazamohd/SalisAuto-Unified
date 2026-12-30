import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  INSURANCE_CUSTOMER_STEP_LABELS,
  type CustomerClaimTracker as ClaimTracker,
  type DeductiblePaymentRail,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { insuranceFlowApi, RepositoryError } from '@/data/repository'
import { cn } from '@/lib/cn'
import { formatDualDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AppNote, AppScreenTitle } from '@/screens/customer-app/bits'
import { ReadError, useErrorText, useRefusalText } from '@/screens/parts/partsFlowBits'
import { InsuranceFlowUnavailable, retryUnlessAnswered, ReviewStateChip, useInsuranceMessage, useLocalized } from './insuranceFlowBits'

/** I4 · The policyholder's claim tracker (`/customer-app/claim?id=`) — HANDOFF
 *  §6, `screens/insurance/Customer-App.html`, in the 390 px customer frame.
 *
 *  Six steps from check-in to collection, the deductible due before repair
 *  starts, and the way to pay it. The customer sees their own share only: the
 *  insurer's amount is not part of this screen.
 *
 *  Paying the deductible in the app needs a payment provider that is not
 *  contracted yet. The server answers 503 and this screen shows its message in
 *  both languages together with the way that works today — pay at the
 *  workshop. It never shows a payment as made unless the server says the
 *  deductible is paid. */

const RAILS: readonly { id: DeductiblePaymentRail; label: string }[] = [
  { id: 'mada', label: 'mada' },
  { id: 'apple_pay', label: 'Apple Pay' },
]

export function CustomerClaimTracker() {
  const [params] = useSearchParams()
  const id = params.get('id')
  if (!insuranceFlowApi) return <InsuranceFlowUnavailable />
  if (!id) {
    return (
      <EmptyState
        icon="ShieldCheck"
        title="No claim chosen"
        description="Your claim opens from the message your workshop sends you."
      />
    )
  }
  return <Tracker claimId={id} key={id} />
}

function Tracker({ claimId }: { claimId: string }) {
  const key = ['customer-claim', claimId] as const
  const query = useQuery({ queryKey: key, queryFn: () => insuranceFlowApi!.customerClaim(claimId), retry: retryUnlessAnswered })
  const title = useBiLabel('My claim')
  const { t } = usePreferences()
  if (query.isLoading) return <Loading label="Loading your claim" />
  if (query.error instanceof RepositoryError && query.error.status === 404) {
    return (
      <div data-testid="claim-not-found">
        <EmptyState
          icon="SearchX"
          title="We couldn't find this claim"
          description="The link may be old, or the claim belongs to another account."
          action={
            <Link
              to="/customer-app/home"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-semibold text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              {t('Back to my home')}
            </Link>
          }
        />
      </div>
    )
  }
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load your claim" />
  }
  const claim = query.data
  return (
    <div className="flex flex-col gap-3.5" data-testid="customer-claim">
      <AppScreenTitle
        back="/customer-app/home"
        title={title.primary}
        caption={`${claim.code} · ${claim.vehicleLabel} · ${claim.garageName}`}
      />
      <StatusCard claim={claim} />
      <PaymentCard claim={claim} queryKey={key} />
      <Progress claim={claim} />
    </div>
  )
}

function headingFor(claim: ClaimTracker): { heading: string; body: string } {
  if (claim.state === 'rejected') {
    return { heading: 'The insurer did not approve this claim', body: 'Contact your workshop for the next step.' }
  }
  const dueDeductible = claim.currentStep === 'deductible' && !claim.deductiblePaid && claim.deductibleHalalas > 0
  if (dueDeductible) {
    return {
      heading: 'Your deductible is due to start the repair',
      body: 'Pay your deductible and the workshop starts the repair.',
    }
  }
  switch (claim.currentStep) {
    case 'checked_in':
    case 'sent':
      return { heading: 'Waiting for the insurer’s decision', body: 'The insurer answers within 24 hours of the workshop sending the estimate.' }
    case 'approved':
      return { heading: 'The insurer approved your claim', body: 'The workshop is preparing the repair.' }
    case 'repair_qc':
      return { heading: 'Your car is being repaired', body: 'The workshop checks the quality before it hands the car back.' }
    case 'collect_rate':
      return { heading: 'Your car is ready to collect', body: 'Collect your car and tell us how the service was.' }
    default:
      return { heading: 'Your claim is in progress', body: 'The workshop will update you at each step.' }
  }
}

function StatusCard({ claim }: { claim: ClaimTracker }) {
  const { t } = usePreferences()
  const { heading, body } = headingFor(claim)
  const due = claim.currentStep === 'deductible' && !claim.deductiblePaid && claim.deductibleHalalas > 0
  return (
    <section
      aria-label={t('Claim status')}
      className={cn(
        'flex flex-col gap-2 rounded-xl border p-4',
        due || claim.state === 'rejected' ? 'border-orange-tint-border bg-orange-tint' : 'border-border bg-card',
      )}
    >
      <ReviewStateChip state={claim.state} />
      <h2 className="m-0 font-display text-base font-bold text-heading">{t(heading)}</h2>
      <p className="m-0 text-sm text-body">{t(body)}</p>
    </section>
  )
}

function PaymentCard({ claim, queryKey }: { claim: ClaimTracker; queryKey: readonly string[] }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const refusalText = useRefusalText()
  const client = useQueryClient()
  const message = useInsuranceMessage()
  const [rail, setRail] = useState<DeductiblePaymentRail>('mada')
  const [error, setError] = useState<unknown>(null)
  const pay = useMutation({
    mutationFn: () => insuranceFlowApi!.payDeductible(claim.claimId, { rail }),
    onSuccess: () => {
      /* The contract answers this route with a refusal until a provider is
       * contracted; a success is read back from the claim, not assumed. */
      setError(null)
      void client.invalidateQueries({ queryKey })
    },
    onError: (cause) => {
      setError(cause)
      if (cause instanceof RepositoryError && cause.status === 409) void client.invalidateQueries({ queryKey })
    },
  })

  if (claim.deductibleHalalas === 0) {
    return (
      <section aria-label={t('Your deductible')} className="rounded-xl border border-border bg-card p-4">
        <p className="m-0 text-sm text-body">{t('This claim has no deductible to pay.')}</p>
      </section>
    )
  }

  const unavailable = error instanceof RepositoryError && error.status === 503
  return (
    <section aria-label={t('Your deductible')} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" data-testid="deductible-card">
      <div className="flex items-center justify-between gap-3">
        <BiLabel label="Your deductible" size="md" />
        <Money halalas={claim.deductibleHalalas} className="text-lg font-bold text-heading" />
      </div>
      {claim.deductibleTotals ? (
        <MoneySummary lines={[]} serverTotals={claim.deductibleTotals} />
      ) : (
        <p className="m-0 text-xs text-muted">{t('Incl. VAT 15%')}</p>
      )}
      <AppNote>{t('The insurer covers the rest of the approved repair.')}</AppNote>

      {claim.deductiblePaid ? (
        <p role="status" className="m-0 flex items-center gap-2 text-sm font-semibold text-blue-ink" data-testid="deductible-paid">
          <Icon name="CircleCheck" size={18} />
          {t('Your deductible is paid')}
        </p>
      ) : (
        <>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 p-0"><BiLabel label="Pay with" size="sm" /></legend>
            <div className="grid grid-cols-2 gap-2">
              {RAILS.map((option) => (
                <label
                  key={option.id}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2',
                    rail === option.id ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-body',
                  )}
                >
                  <input
                    type="radio"
                    name="deductible-rail"
                    className="size-5 shrink-0"
                    checked={rail === option.id}
                    onChange={() => setRail(option.id)}
                  />
                  <span className="text-sm font-semibold">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {unavailable && error instanceof RepositoryError ? (
            <div data-testid="deductible-not-configured">
              <Alert variant="warning" title={t('Paying in the app is not available yet')}>
                <p className="m-0">{error.messages ? refusalText(error.messages) : message('deductiblePaymentNotConfigured')}</p>
                <p className="m-0 mt-2 font-semibold">{t('You can pay your deductible at the workshop.')}</p>
              </Alert>
            </div>
          ) : error ? (
            <Alert variant="error" title={t("Couldn't start the payment")}>
              {errorText(error)}
            </Alert>
          ) : null}
          <Button size="lg" icon="CreditCard" loading={pay.isPending} onClick={() => pay.mutate()}>
            <BiLabel label="Pay now" size="md" inline className="[&>span]:text-inherit" />
          </Button>
        </>
      )}
    </section>
  )
}

function Progress({ claim }: { claim: ClaimTracker }) {
  const { t } = usePreferences()
  const localized = useLocalized()
  const { rtl } = usePreferences()
  return (
    <section aria-label={t('Claim progress')} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <BiLabel label="Claim progress" size="md" />
      <ol className="m-0 flex list-none flex-col gap-0 p-0">
        {claim.steps.map((step, index) => {
          const label = INSURANCE_CUSTOMER_STEP_LABELS[step.step]
          const current = step.step === claim.currentStep && !step.done
          const when = step.at ? formatDualDate(step.at) : null
          return (
            <li key={step.step} aria-current={current ? 'step' : undefined} className="flex min-h-11 items-start gap-3 py-2">
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold',
                  step.done ? 'bg-salis-blue text-white' : current ? 'bg-salis-orange text-on-orange' : 'bg-chip text-muted',
                )}
              >
                {step.done ? <Icon name="Check" size={16} strokeWidth={3} /> : index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-sm font-semibold', current ? 'text-orange-ink' : step.done ? 'text-heading' : 'text-muted')}>
                  {localized(label)}
                  <span className="sr-only"> · {step.done ? t('Done') : current ? t('Now') : t('Upcoming')}</span>
                </span>
                <span aria-hidden="true" lang={rtl ? 'en' : 'ar'} className="text-[11px] text-muted">{rtl ? label.en : label.ar}</span>
                {when ? (
                  <span className="text-xs text-muted">
                    <span lang="ar">{when.hijri}</span> · <span lang="en" dir="ltr">{when.gregorian}</span>
                  </span>
                ) : null}
              </span>
              {current ? <StatusChip variant="attention">{t('Now')}</StatusChip> : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
