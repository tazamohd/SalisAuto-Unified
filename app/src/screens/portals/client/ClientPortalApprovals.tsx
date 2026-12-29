import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MAX_PAGE_SIZE, usePagedCollection, type RowOf } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** «الموافقات · Estimate approvals» (`FleetApprovals.dc.html`), reduced to
 *  what the API answers.
 *
 *  Lists the estimates the workshop has sent and not yet settled
 *  (`GET /estimates?filter[status]=sent`, the same "awaiting" the portal
 *  summary counts in `server/src/routes/portal.ts`). Scope is the server's:
 *  for a customer account `r_self` (drizzle `0014_customer_id_link.sql`)
 *  narrows `estimates` to `customer_id = app_customer()`, so nothing here
 *  filters by identity, and an account with no customer link gets an empty
 *  list rather than someone else's.
 *
 *  Approval is the whole estimate, signed by the customer on `CustomerApproval`
 *  in three steps — a one-time code requested and verified
 *  (`POST /estimates/:id/request-approval-otp`, `/verify-approval-otp`), then
 *  the captured signature sent with the proven code (`/customer-sign`), all
 *  open to a self-scoped caller on their own estimate (DF-007).
 *  This screen only routes there; it signs nothing itself. The
 *  staff approval and per-line decline routes need `estimates:a`, which the
 *  customer role does not hold, so the design's per-line selection, its
 *  automatic approval under a threshold and its credit-limit tile have no
 *  endpoint behind them and are not drawn — a short note says so.
 *
 *  Every tile is a count over the rows held, and the value tile adds the
 *  server's integer `totalHalalas`. Both are only shown when the list holds
 *  every row the server says there is (`rows.length >= page.total`), the same
 *  rule `ClientPortalStatement` applies to a month. */

type Estimate = RowOf<'estimates'> & {
  _id?: string
  _createdAt?: string
  totalHalalas?: number
  validUntil?: string | null
  customerSignedAt?: string | null
}

type Standing = 'awaiting' | 'signed' | 'lapsed'

const STANDING: Record<Standing, { tone: StatusTone; label: string; icon: string }> = {
  awaiting: { tone: 'attention', label: 'Awaiting your approval', icon: 'Clock' },
  signed: { tone: 'progress', label: 'Signed · with the workshop', icon: 'CheckCircle' },
  lapsed: { tone: 'neutral', label: 'Past its validity date', icon: 'CalendarX' },
}

/** Where a sent estimate stands for the customer. A signature is checked first:
 *  once signed, an expiry date passing changes nothing the customer can do. */
function standingOf(estimate: Estimate, now: number): Standing {
  if (estimate.customerSignedAt) return 'signed'
  if (estimate.validUntil && Date.parse(estimate.validUntil) < now) return 'lapsed'
  return 'awaiting'
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

function StandingChip({ standing }: { standing: Standing }) {
  const { t } = usePreferences()
  const meta = STANDING[standing]
  return (
    <StatusChip tone={meta.tone} icon={<Icon name={meta.icon} size={12} />}>
      {t(meta.label)}
    </StatusChip>
  )
}

export function ClientPortalApprovals() {
  return (
    <CustomerOwnPortal>
      <ClientPortalApprovalsRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalApprovalsRecords() {
  const { t, language } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('estimates', {
    pageSize: MAX_PAGE_SIZE,
    sort: 'createdAt:desc',
    filter: { status: 'sent' },
  })

  const rows = (data?.rows ?? []) as readonly Estimate[]
  const total = data?.page.total
  const complete = total !== undefined && !data?.page.totalIsLowerBound && rows.length >= total
  const reliable = complete && !isLoading
  const dash = '—'

  const figures = useMemo(() => {
    const now = Date.now()
    const standings = rows.map((estimate) => ({ estimate, standing: standingOf(estimate, now) }))
    const awaiting = standings.filter((entry) => entry.standing === 'awaiting')
    return {
      standings: new Map(standings.map((entry) => [entry.estimate, entry.standing])),
      awaiting: awaiting.length,
      /* A row without the server's total (a fixture build) would make the sum
       * a silent understatement, so the tile shows the dash instead. */
      awaitingHalalas: awaiting.every((entry) => entry.estimate.totalHalalas !== undefined)
        ? sum(awaiting.map((entry) => entry.estimate.totalHalalas ?? 0))
        : null,
      signed: standings.filter((entry) => entry.standing === 'signed').length,
      lapsed: standings.filter((entry) => entry.standing === 'lapsed').length,
    }
  }, [rows])

  const standing = (estimate: Estimate): Standing => figures.standings.get(estimate) ?? 'awaiting'
  const day = (value: string | null | undefined) => (value ? formatDate(value, language) : dash)
  const open = (estimate: Estimate) =>
    navigate(`/customer-approval?estimate=${encodeURIComponent(estimate._id ?? estimate.id)}`)

  /* `wide` is the phone card's foot: the one action across the card at the
   * full touch height, rather than a small button in a table cell. */
  const action = (estimate: Estimate, wide = false) =>
    standing(estimate) === 'awaiting' ? (
      <Button
        variant="primary"
        size={wide ? 'md' : 'sm'}
        className={wide ? 'w-full' : undefined}
        aria-label={`${t('Review and approve')} ${estimate.id}`}
        onClick={() => open(estimate)}
      >
        <Icon name="ShieldCheck" size={14} />
        {t('Review and approve')}
      </Button>
    ) : (
      <Button
        variant="outline"
        size={wide ? 'md' : 'sm'}
        className={wide ? 'w-full' : undefined}
        aria-label={`${t('View estimate')} ${estimate.id}`}
        onClick={() => open(estimate)}
      >
        {t('View estimate')}
      </Button>
    )

  const columns: Column<Estimate>[] = [
    { header: t('Estimate'), kind: 'id', cell: (estimate) => estimate.id },
    { header: t('Vehicle'), cell: (estimate) => estimate.veh || dash },
    { header: t('Total'), kind: 'money', cell: (estimate) => estimate.totalHalalas ?? dash },
    { header: t('Sent'), cell: (estimate) => day(estimate._createdAt) },
    { header: t('Valid until'), cell: (estimate) => day(estimate.validUntil) },
    { header: t('Status'), cell: (estimate) => <StandingChip standing={standing(estimate)} /> },
    { header: t('Action'), cell: (estimate) => action(estimate) },
  ]

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader
          icon="ShieldCheck"
          title={t('Estimate approvals')}
          subtitle={t('Estimates the workshop has sent you for approval')}
        />
      ) : (
        <PageHeader
          title={t('Estimate approvals')}
          titleEn="Estimate approvals"
          subtitle={t('Estimates the workshop has sent you for approval')}
        />
      )}

      {isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : (
        <>
          {!isLoading && !complete ? (
            <Card tint="orange" className="p-4 text-sm text-orange-ink">
              {`${rows.length} / ${total ?? dash} `}
              {t('estimates are loaded. The counts need all of them, so they are not shown.')}
            </Card>
          ) : null}

          <KpiGrid label="Approval counts" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
            <KpiCard
              label={t('Awaiting your decision')}
              labelEn="Awaiting your decision"
              icon="Clock"
              tone={reliable && figures.awaiting > 0 ? 'attention' : 'default'}
              value={reliable ? String(figures.awaiting) : dash}
            />
            <KpiCard
              label={t('Value awaiting')}
              labelEn="Value awaiting"
              icon="Wallet"
              value={reliable && figures.awaitingHalalas !== null ? <Money halalas={figures.awaitingHalalas} /> : dash}
            />
            <KpiCard
              label={t('Signed by you')}
              labelEn="Signed by you"
              icon="CheckCircle"
              value={reliable ? String(figures.signed) : dash}
              context={reliable ? t('The workshop confirms before work starts') : undefined}
            />
            <KpiCard
              label={t('Past validity')}
              labelEn="Past validity"
              icon="CalendarX"
              value={reliable ? String(figures.lapsed) : dash}
              context={reliable && figures.lapsed > 0 ? t('Ask the workshop to reissue') : undefined}
            />
          </KpiGrid>

          <DataTable
            caption="Estimates awaiting approval"
            columns={columns}
            rows={rows}
            rowKey={(estimate, index) => estimate._id ?? `${estimate.id}-${index}`}
            loading={isLoading}
            minWidth={820}
            emptyState={{
              title: t('Nothing is waiting for your approval'),
              description: t('Estimates the workshop sends you appear here.'),
            }}
            mobileCard={(estimate) => (
              <>
                <MobileCardHeader
                  title={estimate.id}
                  code
                  trailing={<StandingChip standing={standing(estimate)} />}
                />
                <MobileCardRow label={t('Vehicle')}>{estimate.veh || dash}</MobileCardRow>
                <MobileCardRow label={t('Total')}>
                  {estimate.totalHalalas === undefined ? dash : <Money halalas={estimate.totalHalalas} />}
                </MobileCardRow>
                <MobileCardRow label={t('Valid until')}>{day(estimate.validUntil)}</MobileCardRow>
                <div className="pt-2">{action(estimate, true)}</div>
              </>
            )}
          />

          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t(
              'You approve a whole estimate here, with a one-time code. Approving line by line, automatic approval under a limit and a credit limit are not offered in the portal.',
            )}
          </p>
        </>
      )}
    </div>
  )
}
