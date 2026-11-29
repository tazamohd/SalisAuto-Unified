import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PartsCustomerOfferLine } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { partsFlowApi, RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AppScreenTitle } from '@/screens/customer-app/bits'
import { PartsFlowUnavailable, ReadError, RefusalAlert, partsRefusal, useMessageText, useErrorText } from './partsFlowBits'

/** P2 · Customer approves parts (`/customer-app/parts-approval?id=`) — the
 *  customer's side of one parts request (HANDOFF §7,
 *  `screens/parts/CustomerApproval.html`), in the 390 px customer frame.
 *
 *  The customer sees what each part is, where it comes from (the shelf, or a
 *  supplier with a delivery time), and its SALE price; the offer the server
 *  sends has no field that could carry a supplier's cost, name or the markup.
 *  Subtotal, VAT 15% and total are computed from the line amounts
 *  (`MoneySummary`), never typed.
 *
 *  The price is valid until the end of the day it was sent. After that the
 *  screen says so and offers no approval; the workshop sends it again.
 *
 *  Three answers: approve every part; approve only some parts (the rest are
 *  declined) or reject them all, with a reason the workshop reads. Rework is
 *  never billed and extra work needs its own approval, so this screen only
 *  ever answers the parts the workshop listed. */

export function PartsApproval() {
  const [params] = useSearchParams()
  const id = params.get('id')
  if (!partsFlowApi) return <PartsFlowUnavailable />
  if (!id) {
    return (
      <EmptyState
        icon="PackageCheck"
        title="Nothing to approve here"
        description="A parts approval opens from the message your workshop sends you."
      />
    )
  }
  return <Offer requestId={id} key={id} />
}

function sourceLine(line: PartsCustomerOfferLine, t: (key: string) => string): string {
  if (line.source === 'stock') return t('From stock · ready')
  const kind = line.partKind === 'oem' ? t('Genuine') : line.partKind === 'aftermarket' ? t('Aftermarket') : t('Supplier part')
  const eta =
    line.etaDays === null
      ? ''
      : line.etaDays === 0
        ? ` · ${t('arrives today')}`
        : line.etaDays === 1
          ? ` · ${t('arrives tomorrow')}`
          : ` · ${t('arrives in')} ${line.etaDays} ${t('days')}`
  return `${kind}${eta}`
}

function Offer({ requestId }: { requestId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useMessageText()
  const client = useQueryClient()
  const key = ['parts-offer', requestId] as const
  const query = useQuery({ queryKey: key, queryFn: () => partsFlowApi!.offer(requestId) })
  const [keepOldParts, setKeepOldParts] = useState(false)
  const [modifying, setModifying] = useState(false)
  const [note, setNote] = useState('')
  const [kept, setKept] = useState<ReadonlySet<string> | null>(null)
  const [noteMissing, setNoteMissing] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const title = useBiLabel('Approve parts')

  const decide = useMutation({
    mutationFn: (body: Parameters<NonNullable<typeof partsFlowApi>['decide']>[1]) => partsFlowApi!.decide(requestId, body),
    onSuccess: (result) => {
      setError(null)
      client.setQueryData(key, result.offer)
    },
    onError: (cause) => {
      setError(cause)
      /* Answered elsewhere, or the price lapsed meanwhile: read the truth. */
      if (cause instanceof RepositoryError && (cause.status === 409 || cause.status === 422)) {
        void client.invalidateQueries({ queryKey: key })
      }
    },
  })

  if (query.isLoading) return <Loading label="Loading the parts offer" />
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the parts offer" />
  }
  const offer = query.data
  const live = offer.lines.filter((line) => line.state !== 'declined')
  const keptIds = kept ?? new Set(live.map((line) => line.lineId))
  const refusal = partsRefusal(error)
  const answered = offer.status === 'customer_approved' || offer.status === 'customer_rejected'
  const waiting = offer.status === 'sent_to_customer'
  const expired = waiting && offer.expired
  const actionable = waiting && !offer.expired

  const approveAll = () => decide.mutate({ decision: 'approve', keepOldParts })
  const approveSome = () => {
    if (keptIds.size === 0) {
      setNoteMissing(true)
      return
    }
    decide.mutate({
      decision: 'approve',
      lineIds: [...keptIds],
      keepOldParts,
      ...(note.trim() ? { note: note.trim() } : {}),
    })
  }
  const reject = () => {
    if (note.trim() === '') {
      setNoteMissing(true)
      return
    }
    setNoteMissing(false)
    decide.mutate({ decision: 'reject', keepOldParts, note: note.trim() })
  }

  return (
    <div className="flex flex-col gap-3.5" data-testid="parts-approval">
      <AppScreenTitle
        back="/customer-app/home"
        title={title.primary}
        caption={`${title.secondary} · ${offer.vehicleLabel ?? ''} ${offer.jobCode}`.replace(/\s+/g, ' ').trim()}
      />

      {actionable ? (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
          <Icon name="Clock" size={18} className="mt-0.5 flex-shrink-0" />
          <div className="flex flex-col gap-1">
            <BiLabel label="Waiting for your approval" size="sm" />
            <span className="flex flex-wrap items-center gap-2 text-xs">
              <BiLabel label="Price valid until the end of the day" size="sm" inline />
              {offer.priceValidUntil ? <DatePill date={offer.priceValidUntil} /> : null}
            </span>
          </div>
        </div>
      ) : null}

      {expired ? (
        <div data-testid="parts-offer-expired">
          <Alert variant="warning" title={t('This price has expired')} icon="Clock">
            <p className="m-0">{message('priceExpired')}</p>
            {offer.priceValidUntil ? (
              <p className="m-0 mt-2 flex flex-wrap items-center gap-2">
                <BiLabel label="Price was valid until" size="sm" inline />
                <DatePill date={offer.priceValidUntil} />
              </p>
            ) : null}
          </Alert>
        </div>
      ) : null}

      {offer.status === 'customer_approved' ? (
        <div data-testid="parts-offer-approved" role="status" className="flex items-center gap-2 rounded-lg border border-blue-tint-border bg-blue-tint p-3 text-blue-ink">
          <Icon name="CheckCircle2" size={18} />
          <BiLabel label="You approved these parts" size="sm" />
        </div>
      ) : null}
      {offer.status === 'customer_rejected' ? (
        <div data-testid="parts-offer-rejected" role="status" className="flex items-center gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-orange-ink">
          <Icon name="XCircle" size={18} />
          <BiLabel label="You rejected these parts" size="sm" />
        </div>
      ) : null}
      {offer.status === 'open' ? (
        <Alert variant="info">{t('The workshop has not sent this parts offer yet.')}</Alert>
      ) : null}

      {refusal && refusal.kind !== 'priceExpired' ? <RefusalAlert kind={refusal.kind} messages={refusal.messages} /> : null}
      {error && !refusal ? (
        <Alert variant="error" title={t("Couldn't send your answer")}>
          {error instanceof RepositoryError && error.status === 409
            ? t('These parts were already answered.')
            : errorText(error)}
        </Alert>
      ) : null}

      <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-lg border border-border bg-card p-0" aria-label={t('Parts')}>
        {offer.lines.map((line) => {
          const declined = line.state === 'declined'
          return (
            <li key={line.lineId} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className={`text-sm font-semibold ${declined ? 'text-muted line-through' : 'text-heading'}`}>
                  {line.description}
                  {line.qty > 1 ? <span dir="ltr"> × {line.qty}</span> : null}
                </span>
                <span className="text-xs text-muted">{sourceLine(line, t)}</span>
                {declined ? <StatusChip variant="neutral">{t('Declined')}</StatusChip> : null}
              </div>
              <Money halalas={line.lineTotalHalalas} bare className={`text-sm ${declined ? 'text-muted' : 'text-body'}`} />
            </li>
          )
        })}
      </ul>

      <section aria-label={t('Total')}>
        <MoneySummary lines={live.map((line) => line.lineTotalHalalas)} />
      </section>

      {actionable ? (
        <>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2">
            <input
              type="checkbox"
              className="size-11 shrink-0"
              checked={keepOldParts}
              onChange={(event) => setKeepOldParts(event.target.checked)}
            />
            <BiLabel label="Keep my old parts" size="sm" />
          </label>

          {modifying ? (
            <fieldset className="m-0 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
              <legend className="px-1">
                <BiLabel label="Reject or modify" size="sm" />
              </legend>
              <p className="m-0 text-xs text-muted">{t('Untick any part you do not want. Tell the workshop why.')}</p>
              {live.map((line) => (
                <label key={line.lineId} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-11 shrink-0"
                    checked={keptIds.has(line.lineId)}
                    onChange={(event) => {
                      const next = new Set(keptIds)
                      if (event.target.checked) next.add(line.lineId)
                      else next.delete(line.lineId)
                      setKept(next)
                    }}
                  />
                  <span className="text-sm text-body">{line.description}</span>
                </label>
              ))}
              <label className="flex flex-col gap-1">
                <BiLabel label="Your reason or what to change" size="sm" />
                <Textarea
                  value={note}
                  maxLength={500}
                  invalid={noteMissing && note.trim() === ''}
                  aria-describedby={noteMissing ? 'parts-note-error' : undefined}
                  onChange={(event) => {
                    setNote(event.target.value)
                    if (event.target.value.trim() !== '') setNoteMissing(false)
                  }}
                />
              </label>
              {noteMissing ? (
                <p id="parts-note-error" role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink">
                  <Icon name="AlertTriangle" size={16} />
                  {t('Say why the parts are rejected or what to change.')}
                </p>
              ) : null}
              <div className="flex flex-col gap-2">
                <Button variant="secondary" loading={decide.isPending} onClick={approveSome}>
                  <BiLabel label="Approve only the ticked parts" size="sm" inline />
                </Button>
                <Button variant="outline" loading={decide.isPending} onClick={reject}>
                  <BiLabel label="Reject all parts" size="sm" inline />
                </Button>
              </div>
            </fieldset>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button size="lg" loading={decide.isPending} onClick={approveAll}>
              <BiLabel label="Approve parts" size="md" inline className="[&>span]:text-inherit" />
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" aria-expanded={modifying} onClick={() => setModifying((open) => !open)}>
                <BiLabel label="Reject or modify" size="sm" inline />
              </Button>
              <AdvisorCall phone={offer.workshopPhone} />
            </div>
          </div>
        </>
      ) : null}

      {!actionable ? (
        <div className="flex flex-col gap-2">
          <AdvisorCall phone={offer.workshopPhone} />
        </div>
      ) : null}

      {answered || expired ? (
        <p className="m-0 text-xs text-muted">
          {offer.keepOldParts ? t('You asked to keep your old parts.') : null}
        </p>
      ) : null}
    </div>
  )
}

/** Dials the workshop only when the offer carries its number; otherwise it
 *  tells the customer to get in touch, without a number. */
function AdvisorCall({ phone }: { phone: string | null }) {
  const label = useBiLabel('Call the advisor')
  if (!phone) {
    return (
      <p className="m-0 inline-flex min-h-11 items-center gap-2 text-sm text-muted">
        <Icon name="Phone" size={16} />
        <BiLabel label="Contact your workshop" size="sm" inline />
      </p>
    )
  }
  return (
    <a
      href={`tel:${phone.replace(/\s+/g, '')}`}
      aria-label={label.both}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-link no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
    >
      <Icon name="Phone" size={16} />
      <BiLabel label="Call the advisor" size="sm" inline />
      <span dir="ltr" className="font-mono">{phone}</span>
    </a>
  )
}
