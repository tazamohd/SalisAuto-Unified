import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DetailPage, type DetailSection } from '@/components/shell/DetailPage'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { MaybeHiddenMoney, Money, parseSar } from '@/components/ui/Money'
import { EmptyState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useRecord, queryKeys, type RowOf } from '@/data/useCollection'
import { canApprove } from '@/data/rbac'
import { estimateMayEdit } from '@contract'
import { history, isLive, type EntityHistory } from '@/data/repository'
import { useEstimateFleetSection } from './EstimateFleetDecision'
import { estimateMayApprove, estimateMayReject } from './estimate-eligibility'
import { serverMessage } from './delivery-api'
import {
  approveEstimate,
  rejectEstimate,
  declineEstimateLine,
  fetchEstimateLines,
  transitionFailureMessage,
  RepositoryError,
  type EstimateLineRow,
} from './api'

/** The live estimate row carries the VAT split and the raise/approve identities
 *  the server now exposes (F-029); the fixture row carries only the pre-formatted
 *  `amount`, so every added field is optional and the screen degrades to the
 *  grand total alone. */
type Estimate = RowOf<'estimates'> & {
  _id?: string
  submittedBy?: string | null
  approvedBy?: string | null
  customerSignedAt?: string | null
}

/** A single estimate: its line items, its total, and the approve/reject
 *  decision — rendered in the shared `DetailPage` frame agent 09 built.
 *
 *  The design mocks up "recommended services" and "inspection findings", but an
 *  estimate is its line items: `GET /estimates/:id/lines` returns them, and the
 *  total is the one the server computed and stored (`amount`). Nothing here
 *  totals money in the browser — Part 5b forbids it, and the estimate already
 *  carries the figure ZATCA-rated server-side.
 *
 *  Approve and reject go through the estimate actions, which the server gates on
 *  `estimates:a`, the SAR ceiling and segregation of duties. `canApprove`
 *  mirrors the first two so the button reads honestly; the server is the
 *  boundary.
 *
 *  The estimate row does not expose its subtotal/VAT split (only the grand
 *  total), so the breakdown the design shows is not reconstructable here without
 *  inventing the numbers — the summary shows the server total and the honest
 *  line items instead. See `workshop-approval-gaps.test.ts`. */
export function EstimateDetail() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { role, can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const id = params.get('id')
  /* Fetched by the id the link carries (the server resolves `EST-…` codes
   * and ULIDs), not found in `useCollection('estimates')` — page 1 of 25,
   * where an estimate past row 25 was "not found" after a reload (DEF-002).
   * With no id the demo build shows the first estimate, as the design does.
   * Against the server it shows none: approve and decline act on what is on
   * the screen, and nobody chose the first estimate on file. */
  const estimates = useRecord('estimates', id, { orFirst: !isLive })
  const [busy, setBusy] = useState(false)
  const [decliningLine, setDecliningLine] = useState<string | null>(null)

  const estimate = estimates.data as Estimate | undefined

  const ref = estimate?._id ?? estimate?.id

  /* Declined Job Tracking (Sprint 1, P0): which of this estimate's lines
   * already carry an active declined-job record, so a line already declined
   * offers "Declined", not a second "Decline this line" button — the server's
   * unique index would refuse the duplicate anyway, but the honest UI never
   * offers an action it knows will be refused. */
  const declinedForEstimate = useCollection(
    'declinedJobs',
    { filter: { estimateId: ref ?? '' }, pageSize: 200 },
    { enabled: Boolean(ref) },
  )
  const declinedLineIds = new Set(
    (declinedForEstimate.data ?? [])
      .filter((row) => row.status === 'declined' && Boolean(row.estimateLineId))
      .map((row) => row.estimateLineId as string)
  )

  /* Line items are a sub-resource, not a collection — fetched directly. In the
   * fixture build the call throws `unsupported`; the screen renders that as an
   * honest "connect the API" empty state rather than a fabricated line. */
  const lines = useQuery<{ rows: EstimateLineRow[] }, RepositoryError>({
    queryKey: ['estimate-lines', ref],
    queryFn: () => fetchEstimateLines(ref as string),
    enabled: Boolean(ref),
    retry: false,
  })

  const fleetSection = useEstimateFleetSection(ref, estimate?.status, estimate?.totalHalalas)

  /* The audit trail — who raised the estimate versus who approved it, and the
   * server-computed segregation-of-duties conflicts (F-004 / F-029). Live only:
   * the accessor is null on the fixtures, the query never runs, and the section
   * shows the honest note that the trail needs the API. */
  const trail = useQuery<EntityHistory, RepositoryError>({
    queryKey: ['estimate-history', ref],
    queryFn: () => history!.estimate(ref as string),
    enabled: Boolean(ref) && Boolean(history),
    retry: false,
  })

  /* Null when the server withheld the price from this role. */
  const amount = useMemo(() => {
    if (!estimate) return null
    if (estimate.totalHalalas != null) return estimate.totalHalalas / 100
    return estimate.amount === null ? null : parseSar(estimate.amount)
  }, [estimate])

  async function decide(action: 'approve' | 'reject') {
    if (!estimate || !ref) return
    if (action === 'reject') {
      const ok = await confirm({
        title: 'Reject estimate?',
        description: `${estimate.id} — ${estimate.cust}. The customer is notified.`,
        icon: 'X',
        confirmLabel: 'Reject',
        destructive: true,
        variant: 'lifecycle',
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      if (action === 'approve') {
        await approveEstimate(ref)
        toast.show({ title: t('Estimate approved'), description: `${estimate.id}` })
      } else {
        await rejectEstimate(ref, 'Rejected from the estimate detail.')
        toast.show({ title: t('Estimate rejected'), description: `${estimate.id}`, error: true })
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
    } catch (cause) {
      toast.show({
        title: action === 'approve' ? t('Approval failed') : t('Rejection failed'),
        description: serverMessage(
          cause,
          language,
          transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        ),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  /** Declines one line (Sprint 1, P0). Distinct from the whole-estimate
   *  "Decline" action above it: this takes one item off the estimate and tracks
   *  it for follow-up while the rest stays live, which is the point of the feature — a
   *  customer who says no to the brake job but yes to the oil change should
   *  not turn the whole estimate into a rejection. */
  async function declineLine(line: EstimateLineRow) {
    if (!ref) return
    const ok = await confirm({
      title: 'Decline this line?',
      description: [
        `${line.description}.`,
        t('It comes off the estimate, the total goes down, and it is kept for follow-up.'),
        ...(estimate?.status === 'sent'
          ? [t('An approval link already sent stops working, so send a new one.')]
          : []),
      ].join(' '),
      icon: 'X',
      confirmLabel: 'Decline line',
      destructive: true,
      variant: 'lifecycle',
    })
    if (!ok) return
    setDecliningLine(line.id)
    try {
      await declineEstimateLine(ref, line.id, {
        reasonCategory: 'other',
        safetySeverity: 'monitor',
      })
      toast.show({ title: t('Line declined'), description: line.description, error: true })
      void client.invalidateQueries({ queryKey: queryKeys.all('declinedJobs') })
      void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      void client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      void client.invalidateQueries({ queryKey: ['estimate-lines', ref] })
      void client.invalidateQueries({ queryKey: ['estimate-history', ref] })
    } catch (cause) {
      toast.show({
        title: t('Could not decline'),
        description: serverMessage(
          cause,
          language,
          transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.'))
        ),
        error: true,
      })
    } finally {
      setDecliningLine(null)
    }
  }

  const back = { to: '/estimates', label: 'Back to Estimates' }

  if (estimates.isLoading) {
    return <DetailPage title={t('Estimate')} back={back} loading />
  }
  if (estimates.isError) {
    return (
      <DetailPage
        title={t('Estimate')}
        back={back}
        error={{ message: estimates.error?.message, onRetry: () => void estimates.refetch() }}
      />
    )
  }
  if (!estimate) {
    return (
      <DetailPage
        title={t('Estimate')}
        back={back}
        notFound={{
          title: id ? 'Estimate not found' : 'No estimate chosen',
          description: id
            ? 'It may have been deleted, or the link is out of date.'
            : 'Open one from the list of estimates.',
          action: (
            <Link to="/estimates" className="font-action text-[13px] font-medium">
              {t('Back to Estimates')}
            </Link>
          ),
        }}
      />
    )
  }

  const decided = estimate.status === 'approved' || estimate.status === 'rejected'
  /* The shared eligibility rule (SAL-D2): a draft or a sent estimate may be
   * approved, and an expired one only declined. The API enforces the same
   * rule — this is the button agreeing with the server, not replacing it. */
  const mayApprove =
    can('estimates', 'a') &&
    amount !== null &&
    canApprove(role, amount, 'estimates') &&
    !decided &&
    estimateMayApprove(estimate.status)
  const mayReject =
    can('estimates', 'a') && !decided && estimateMayReject(estimate.status)

  const lineRows = lines.data?.rows ?? []
  /* A signed estimate is settled, and the last line is declined by rejecting
   * the whole estimate; the server refuses both. */
  const mayDeclineLine = mayApprove && estimateMayEdit(estimate) && lineRows.length > 1
  /* What was declined and taken off, so it does not simply vanish. */
  const takenOff = lines.data
    ? (declinedForEstimate.data ?? []).filter(
        (row) => row.status !== 'approved_later' && !lineRows.some((line) => line.id === row.estimateLineId)
      )
    : []

  const sections: DetailSection[] = [
    {
      id: 'lines',
      title: 'Line items',
      icon: 'Wrench',
      span: 'full',
      children: (<>{lines.isLoading ? (
        <Loading inline label="Loading line items..." />
      ) : lineRows.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lineRows.map((line) => {
            const declined = declinedLineIds.has(line.id)
            return (
              <li
                key={line.id}
                className="flex items-center gap-3 border-0 border-b border-solid border-border py-2 last:border-b-0"
              >
                <span className="flex flex-shrink-0 rounded-lg bg-blue-tint p-2 text-blue-ink">
                  <Icon name={line.kind === 'labour' ? 'Clock' : 'Package'} size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-heading">
                    {line.description}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {line.qty}
                    {line.unitPriceHalalas === null ? null : (
                      <>
                        {' × '}
                        <Money sar={line.unitPriceHalalas / 100} bare className="text-muted" />
                      </>
                    )}
                    {line.partSku ? ` · ${line.partSku}` : ''}
                  </p>
                </div>
                {/* Unit price is stored; a per-line total is a client money
                    calculation, so the qty and unit are shown and the server
                    total below is the only summed figure. */}
                <MaybeHiddenMoney halalas={line.unitPriceHalalas} className="flex-shrink-0 text-[13px] text-muted" />
                {/* Declined Job Tracking (Sprint 1, P0): a line already tracked
                    shows a badge, not a second decline button the server would
                    refuse. Gated on the same authority as the whole-estimate
                    decision — declining is deciding, not merely viewing. */}
                {/* A line declined before declining took it off can still be here. */}
                {mayApprove && declined ? <StatusBadge value="declined" label={t('Declined')} /> : null}
                {mayDeclineLine ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-shrink-0"
                      onClick={() => void declineLine(line)}
                      disabled={decliningLine === line.id}
                    >
                      {t(decliningLine === line.id ? 'Declining...' : declined ? 'Take off' : 'Decline this line')}
                    </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState
          icon="ReceiptText"
          title={t('No line items to show')}
          description={
            lines.isError
              ? t('Line items load from the API. Connect a live server to see them.')
              : t('This estimate has no line items yet.')
          }
        />
      )}
      {takenOff.length > 0 ? (
        <section className="mt-4 border-0 border-t border-solid border-border pt-3">
          <h3 className="m-0 text-[13px] font-bold text-heading">{t('Declined and taken off')}</h3>
          <p className="m-0 mt-0.5 text-[11px] text-muted">{t('Not in the total.')}</p>
          <ul className="m-0 mt-1 flex list-none flex-col p-0">
            {takenOff.map((row) => (
              <li key={row._id} className="flex items-center gap-3 py-2">
                <p className="m-0 min-w-0 flex-1 truncate text-[13px] text-body">{row.description}</p>
                {row.valueHalalas === null ? null : (
                  <Money sar={row.valueHalalas / 100} className="flex-shrink-0 text-[13px] text-muted" />
                )}
                <StatusBadge value="declined" label={t('Declined')} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}</>),
    },
    {
      id: 'total',
      title: 'Total',
      icon: 'Calculator',
      span: 'half',
      children: (
        <div className="flex flex-col gap-2">
          {/* When the server exposes the split (live), each figure is its own —
              subtotal, discount and VAT are displayed, never summed here. The
              fixture row carries only the grand total, so that alone is shown. */}
          {estimate.subtotalHalalas != null ? (
            <>
              <div className="flex items-baseline justify-between text-[13px] text-body">
                <span>{t('Subtotal')}</span>
                <Money sar={estimate.subtotalHalalas / 100} className="text-body" />
              </div>
              {estimate.discountHalalas ? (
                <div className="flex items-baseline justify-between text-[13px] text-body">
                  <span>{t('Discount')}</span>
                  <Money sar={-(estimate.discountHalalas / 100)} className="text-body" />
                </div>
              ) : null}
              <div className="flex items-baseline justify-between text-[13px] text-body">
                <span>{t('VAT')}</span>
                <Money sar={(estimate.taxHalalas ?? 0) / 100} className="text-body" />
              </div>
            </>
          ) : null}
          <div className="flex items-baseline justify-between border-t border-border pt-2 text-base font-bold text-heading first:border-t-0 first:pt-0">
            <span>{t('Grand total')}</span>
            <MaybeHiddenMoney halalas={estimate.totalHalalas} amount={estimate.amount} className="font-bold" />
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            {t('VAT is included and computed server-side at the ZATCA rate.')}
          </p>
        </div>
      ),
    },
    ...(fleetSection ? [fleetSection] : []),
    {
      id: 'audit',
      title: 'Who raised, who approved',
      icon: 'ShieldCheck',
      span: 'half',
      children: history ? (
        trail.isLoading ? (
          <Loading inline label="Loading audit trail..." />
        ) : trail.isError ? (
          <EmptyState
            icon="ShieldAlert"
            title={t("Couldn't load the audit trail")}
            description={trail.error?.message}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('Raised by')}</span>
                <span className="font-semibold text-heading">{estimate.submittedBy || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('Approved by')}</span>
                <span className="font-semibold text-heading">{estimate.approvedBy || '—'}</span>
              </div>
            </div>

            {(trail.data?.sodConflicts.length ?? 0) > 0 ? (
              <div
                role="note"
                className="flex items-start gap-2.5 rounded-lg border border-orange-tint-border bg-orange-tint p-3"
              >
                <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-salis-orange-ink">
                    {t('Segregation-of-duties conflict')}
                  </p>
                  {trail.data?.sodConflicts.map((c) => (
                    <p key={`${c.a}-${c.b}`} className="mt-0.5 text-[11.5px] text-body">
                      {t(c.a)} + {t(c.b)} — {c.risk}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            {trail.data?.entries.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {trail.data.entries.map((entry) => {
                  const conflicted = (trail.data?.sodConflicts ?? []).some(
                    (c) => c.actorId === entry.actorId
                  )
                  return (
                    <li
                      key={entry.id}
                      className={
                        'flex items-start gap-2.5 rounded-lg p-2 ' +
                        (conflicted ? 'bg-salis-orange/[.07]' : '')
                      }
                    >
                      <Icon
                        name={conflicted ? 'AlertTriangle' : 'CircleDot'}
                        size={14}
                        className={
                          'mt-0.5 flex-shrink-0 ' +
                          (conflicted ? 'text-salis-orange-ink' : 'text-muted')
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold text-heading">
                          {t(entry.action)}
                          {entry.activities.length ? (
                            <span className="ms-1.5 font-normal text-muted">
                              · {entry.activities.map((a) => t(a)).join(', ')}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {entry.actorRole || t('unknown role')}
                          {entry.at ? ` · ${t(entry.at)}` : ''}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-[12px] text-muted">{t('No trail entries recorded yet.')}</p>
            )}
          </div>
        )
      ) : (
        <p className="text-[12px] leading-relaxed text-muted">
          {t(
            'Who raised versus who approved — and any segregation-of-duties conflict — comes from the audit trail. Connect a live server to read it.'
          )}
        </p>
      ),
    },
  ]

  return (
    <DetailPage
      back={back}
      title={estimate.id}
      titleCode
      subtitle={`${estimate.cust} · ${estimate.veh}`}
      avatar={{ icon: 'FileCheck' }}
      status={<StatusBadge value={estimate.status} label={t(estimate.status)} />}
      summary={[{ label: 'Amount', value: <MaybeHiddenMoney halalas={estimate.totalHalalas} amount={estimate.amount} />, icon: 'Banknote' }]}
      actions={
        <>
          {mayApprove ? (
            <Button size="md" onClick={() => void decide('approve')} disabled={busy}>
              <Icon name="Check" size={15} />
              {t(busy ? 'Saving...' : 'Approve')}
            </Button>
          ) : null}
          {mayReject ? (
            <Button
              variant="outline"
              size="md"
              className="border-salis-orange/[.4] text-salis-orange-ink hover:bg-salis-orange/[.07]"
              onClick={() => void decide('reject')}
              disabled={busy}
            >
              {t('Decline')}
            </Button>
          ) : null}
          {/* Named "Preview", not "Send": there is no automated delivery
              channel (email/SMS/WhatsApp) that puts this link in front of
              the customer — an advisor shares it, or walks the customer
              through it, themselves. Opens the exact record the customer
              would see: same id, same real total, same line items. */}
          <Button
            variant="outline"
            size="md"
            onClick={() => window.open(`/customer-approval?estimate=${encodeURIComponent(ref ?? estimate.id)}`, '_blank')}
          >
            <Icon name="ExternalLink" size={15} />
            {t('Preview Customer Approval')}
          </Button>
          {!isMobile && (
            <Button
              variant="subtle"
              size="md"
              onClick={() => window.open(`/estimate-print?id=${encodeURIComponent(estimate.id)}`, '_blank')}
            >
              <Icon name="Printer" size={15} />
              {t('Print')}
            </Button>
          )}
        </>
      }
      readOnly={decided ? `${t('This estimate is')} ${t(estimate.status)}.` : undefined}
      sections={sections}
    />
  )
}
