import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DetailPage, type DetailSection } from '@/components/shell/DetailPage'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { Money, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useRecord, useUpdate, queryKeys, type RowOf } from '@/data/useCollection'
import { canApprove } from '@/data/rbac'
import { history, isLive, type EntityHistory } from '@/data/repository'
import { estimateMayApprove, estimateMayReject } from './estimate-eligibility'
import { EstimateLinesEditor } from './EstimateLinesEditor'
import { useEstimateRefusalText } from './estimate-refusals'
import {
  approveEstimate,
  rejectEstimate,
  declineEstimateLine,
  fetchEstimateLines,
  RepositoryError,
  type EstimateLineRow,
} from './api'

/** The live estimate row carries the VAT split and the raise/approve identities
 *  the server now exposes (F-029); the fixture row carries only the pre-formatted
 *  `amount`, so every added field is optional and the screen degrades to the
 *  grand total alone. */
type Estimate = RowOf<'estimates'> & {
  _id?: string
  totalHalalas?: number
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  submittedBy?: string | null
  approvedBy?: string | null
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
  const { t } = usePreferences()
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
   * No id shows the first estimate, as the design does. */
  const estimates = useRecord('estimates', id)
  const putForward = useUpdate('estimates')
  const refusalText = useEstimateRefusalText()
  const [busy, setBusy] = useState(false)
  const [decliningLine, setDecliningLine] = useState<string | null>(null)

  const estimate = estimates.data as Estimate | undefined

  const ref = estimate?._id ?? estimate?.id

  /* Declined Job Tracking (Sprint 1, P0): which of this estimate's lines
   * already carry an active declined-job record, so a line already declined
   * offers "Declined", not a second "Decline this line" button — the server's
   * unique index would refuse the duplicate anyway, but the honest UI never
   * offers an action it knows will be refused. */
  const declinedForEstimate = useCollection('declinedJobs', {
    filter: { estimateId: ref ?? '' },
    pageSize: 200,
  })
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

  const amount = useMemo(() => {
    if (!estimate) return 0
    return estimate.totalHalalas != null ? estimate.totalHalalas / 100 : parseSar(estimate.amount)
  }, [estimate])

  async function decide(action: 'approve' | 'reject') {
    if (!estimate || !ref) return
    /* C3 (22–23 Nov audit): the lifecycle only allows sent → approved, so the
     * in-shop path on a draft is explicit — confirm, put it forward through
     * the same PATCH the approval-link send uses (draft → sent is on the edit
     * whitelist), then approve. The customer's signature stays its own fact,
     * taken by the approval link or the counter SMS code. */
    const wasDraft = estimate.status === 'draft'
    if (action === 'approve' && wasDraft) {
      const ok = await confirm({
        title: 'Send and approve?',
        description:
          'This estimate is still a draft. It will be marked as sent — put forward to the customer — and then approved in one step. The customer still signs separately (approval link, or the SMS code at the counter).',
        icon: 'Send',
        confirmLabel: 'Send & approve',
        variant: 'lifecycle',
      })
      if (!ok) return
    }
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
        if (wasDraft) {
          await putForward.mutateAsync({ id: ref, patch: { status: 'sent' } as Partial<RowOf<'estimates'>> })
        }
        await approveEstimate(ref)
        toast.show({ title: t('Estimate approved'), description: `${estimate.id}` })
      } else {
        await rejectEstimate(ref, 'Rejected from the estimate detail.')
        toast.show({ title: t('Estimate rejected'), description: `${estimate.id}`, error: true })
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
    } catch (cause) {
      /* The server's own refusal, shown rather than swallowed (the audit's
       * silent 422), with the known lifecycle, ceiling and
       * segregation-of-duties sentences read in Arabic too
       * (`estimate-refusals.ts`). */
      toast.show({
        title: action === 'approve' ? t('Approval failed') : t('Rejection failed'),
        description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  /** Declines one line (Sprint 1, P0). Distinct from the whole-estimate
   *  "Decline" action above it: this tracks one item for follow-up while the
   *  rest of the estimate stays live, which is the point of the feature — a
   *  customer who says no to the brake job but yes to the oil change should
   *  not turn the whole estimate into a rejection. */
  async function declineLine(line: EstimateLineRow) {
    if (!ref) return
    const ok = await confirm({
      title: 'Decline this line?',
      description: `${line.description}. Tracked for advisor follow-up; the rest of the estimate is unaffected.`,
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
    } catch (cause) {
      toast.show({
        title: t('Could not decline'),
        description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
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
          title: 'Estimate not found',
          description: 'It may have been deleted, or the link is out of date.',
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
  /* The shared eligibility rule (SAL-11): only a quote that was sent may be
   * approved, and only a sent or expired one may be declined. A draft has to
   * be sent first, and the API refuses it either way — this is the button
   * agreeing with the server, not replacing it. */
  const mayApprove =
    can('estimates', 'a') &&
    canApprove(role, amount, 'estimates') &&
    !decided &&
    estimateMayApprove(estimate.status)
  const mayReject =
    can('estimates', 'a') && !decided && estimateMayReject(estimate.status)
  /* C3: the in-shop path for a draft — put it forward (PATCH, which needs
   * `estimates:e`) and approve (the action, which needs `estimates:a` plus
   * the ceiling), as one confirmed flow. Live only: neither call exists on
   * the fixtures. */
  const maySendAndApprove =
    isLive &&
    estimate.status === 'draft' &&
    can('estimates', 'e') &&
    can('estimates', 'a') &&
    canApprove(role, amount, 'estimates')
  /* C2: while the estimate is still undecided, its lines stay editable —
   * draft and sent are the two states the server's full-replace PATCH
   * accepts lines for. */
  const linesEditable =
    isLive && can('estimates', 'e') && (estimate.status === 'draft' || estimate.status === 'sent')

  const lineRows = lines.data?.rows ?? []

  const sections: DetailSection[] = [
    {
      id: 'lines',
      title: 'Line items',
      icon: 'Wrench',
      span: 'full',
      children: lines.isLoading ? (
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
                    {line.qty} × <Money sar={line.unitPriceHalalas / 100} bare className="text-muted" />
                    {line.partSku ? ` · ${line.partSku}` : ''}
                  </p>
                </div>
                {/* Unit price is stored; a per-line total is a client money
                    calculation, so the qty and unit are shown and the server
                    total below is the only summed figure. */}
                <Money sar={line.unitPriceHalalas / 100} className="flex-shrink-0 text-[13px] text-muted" />
                {/* Declined Job Tracking (Sprint 1, P0): a line already tracked
                    shows a badge, not a second decline button the server would
                    refuse. Gated on the same authority as the whole-estimate
                    decision — declining is deciding, not merely viewing. */}
                {mayApprove ? (
                  declined ? (
                    <StatusBadge value="declined" label={t('Declined')} />
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-shrink-0"
                      onClick={() => void declineLine(line)}
                      disabled={decliningLine === line.id}
                    >
                      {t(decliningLine === line.id ? 'Declining...' : 'Decline this line')}
                    </Button>
                  )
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
      ),
    },
    ...(linesEditable && ref
      ? [
          {
            id: 'edit-lines',
            title: 'Edit line items',
            icon: 'ListChecks',
            span: 'full',
            /* The editor saves by full replace, so it must be seeded with the
             * set the server actually holds. While that set is still loading —
             * or failed to load — an editor over an empty/stale seed would
             * silently drop the existing lines on save (Codex finding 4), so
             * neither state renders anything savable. */
            children: lines.isLoading ? (
              <Loading inline label="Loading line items..." />
            ) : lines.isError || !lines.data ? (
              <ErrorState
                description={t("Line items load from the workshop's server. They could not be read just now.")}
                onRetry={() => void lines.refetch()}
              />
            ) : (
              <EstimateLinesEditor
                estimateRef={ref}
                lines={lines.data.rows}
                onSaved={async () => {
                  await client.invalidateQueries({ queryKey: ['estimate-lines', ref] })
                  await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
                }}
              />
            ),
          } satisfies DetailSection,
        ]
      : []),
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
            <Money sar={amount} className="font-bold" />
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            {t('VAT is included and computed server-side at the ZATCA rate.')}
          </p>
        </div>
      ),
    },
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
      summary={[{ label: 'Amount', value: <Money sar={amount} />, icon: 'Banknote' }]}
      actions={
        <>
          {mayApprove ? (
            <Button size="md" onClick={() => void decide('approve')} disabled={busy}>
              <Icon name="Check" size={15} />
              {t(busy ? 'Saving...' : 'Approve')}
            </Button>
          ) : maySendAndApprove ? (
            /* C3: the draft's one-flow in-shop decision — confirmed, then
             * sent (PATCH) and approved (the action) in that order. */
            <Button size="md" onClick={() => void decide('approve')} disabled={busy}>
              <Icon name="Send" size={15} />
              {t(busy ? 'Saving...' : 'Send & approve')}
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
      readOnly={
        decided
          ? `${t('This estimate is')} ${t(estimate.status)}.`
          : estimate.status === 'draft' && !maySendAndApprove
            ? t('This estimate has to be sent before it can be decided.')
            : undefined
      }
      sections={sections}
    />
  )
}
