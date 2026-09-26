import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { platformApi, type PlatformSubscriptionRequest } from '@/data/repository'
import { SUBSCRIPTION_REQUEST_TRANSITIONS, type SubscriptionRequestStatus } from '@/data/admin-types'
import { Pill, type Tone } from '../compliance/shared'
import { AdminPage, Instant, LiveOnlyNotice, PlatformOnlyNotice, errorMessage, isForbidden } from './admin-shared'

const STATUS_TONE: Record<SubscriptionRequestStatus, Tone> = { pending: 'orange', approved: 'blue', rejected: 'neutral' }

/** Super Admin — the platform console (BLK-013 wave 2, pack AH).
 *
 *  Was MOCK_ONLY, then an honest GAP: invented tenants, plans and usage. It now
 *  reads `GET /platform/organizations` for the headline figures (organizations
 *  by plan and status, pending requests — all counted by the server) and
 *  reviews tenants' plan-change requests: the approve/reject that
 *  `routes/subscription.ts` deliberately left to the platform side.
 *
 *  Review follows the contract's transition table — a pending request is
 *  approved or rejected, once — and the buttons read the same table. Approving
 *  moves the organization's plan; the server refuses (409) when the
 *  organization has since left the plan the request was filed against, and
 *  the message says so. Who reviewed and when are stamped by the server.
 *
 *  Platform accounts only; any other account sees why. */
export function SuperAdmin() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  const overview = useQuery({
    queryKey: ['platform', 'organizations'],
    queryFn: () => platformApi!.organizations(),
    enabled: platformApi !== null,
    /* A 403 is an answer (a tenant account), not a fault to retry. */
    retry: (failures, error) => !isForbidden(error) && failures < 2,
  })
  const requests = useQuery({
    queryKey: ['platform', 'subscription-requests', filter],
    queryFn: () => platformApi!.subscriptionRequests(filter === 'pending' ? 'pending' : undefined),
    enabled: platformApi !== null,
    retry: (failures, error) => !isForbidden(error) && failures < 2,
  })

  let body
  if (platformApi === null) {
    body = <LiveOnlyNotice icon="Shield" title={t('The platform console needs the live API')} source="GET /platform/organizations" />
  } else if (overview.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading the platform…')} /></Card>
  } else if (isForbidden(overview.error)) {
    body = <PlatformOnlyNotice />
  } else if (overview.error || !overview.data) {
    body = <Card className="p-6"><ErrorState title={t('Could not read the platform')} description={errorMessage(overview.error)} onRetry={() => void overview.refetch()} /></Card>
  } else {
    const { totals } = overview.data
    body = (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard label={t('Organizations')} value={String(totals.organizations)} icon="Building2" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Pending plan requests')} value={String(totals.pendingRequests)} icon="Clock" bg="var(--tint-orange)" fg="var(--salis-orange)" />
          <KpiCard label={t('Plans in use')} value={String(totals.byPlan.length)} icon="CreditCard" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Active organizations')} value={String(totals.byStatus.find((s) => s.status === 'active')?.count ?? 0)} icon="CheckCircle2" bg="var(--tint-blue)" fg="var(--salis-blue)" />
        </div>
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="m-0 text-sm font-semibold text-heading">{t('Organizations by plan')}</h2>
          <div className="flex flex-wrap gap-2">
            {totals.byPlan.map((p) => (
              <Pill key={p.plan} tone="navy">
                <span className="capitalize">{p.plan}</span> · {p.count}
              </Pill>
            ))}
          </div>
          <p className="m-0 text-[12px] text-muted">{t('No plan catalogue exists, so no price, seat or storage limit is shown beside a plan.')}</p>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
              <Icon name="CreditCard" size={16} className="text-salis-blue" /> {t('Plan change requests')}
            </h2>
            <Select value={filter} onChange={(e) => setFilter(e.target.value as 'pending' | 'all')} aria-label={t('Which requests')}>
              <option value="pending">{t('Pending review')}</option>
              <option value="all">{t('All requests')}</option>
            </Select>
          </div>
          {requests.isLoading ? (
            <Loading inline label={t('Reading requests…')} />
          ) : requests.error || !requests.data ? (
            <ErrorState description={errorMessage(requests.error)} onRetry={() => void requests.refetch()} />
          ) : requests.data.rows.length === 0 ? (
            <EmptyState icon="CheckCircle2" title={filter === 'pending' ? t('No requests waiting for review') : t('No plan change requests yet')} />
          ) : (
            <div className="grid gap-3">
              {requests.data.rows.map((row) => (
                <RequestCard key={row.id} row={row} />
              ))}
            </div>
          )}
        </Card>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Shield" title={t('Super Admin')} subtitle={t('Platform Control')}>
      {body}
    </AdminPage>
  )
}

function RequestCard({ row }: { row: PlatformSubscriptionRequest }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const moves = SUBSCRIPTION_REQUEST_TRANSITIONS[row.status]

  const review = async (decision: 'approved' | 'rejected') => {
    if (!platformApi) return
    setBusy(true)
    try {
      await platformApi.review(row.id, decision, note.trim() || undefined)
      await client.invalidateQueries({ queryKey: ['platform'] })
      toast.show({ title: decision === 'approved' ? t('Request approved') : t('Request rejected'), description: row.orgName ?? row.orgId })
    } catch (cause) {
      toast.show({ title: t('Could not review the request'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3" data-request={row.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="m-0 text-[14px] font-semibold text-heading">{row.orgName ?? row.orgId}</p>
          <p className="m-0 text-[13px] text-body">
            <span dir="ltr" className="font-mono">{row.fromPlan} → {row.toPlan}</span>{' '}
            <span className="text-muted">({row.direction === 'upgrade' ? t('Upgrade') : t('Downgrade')})</span>
          </p>
        </div>
        <Pill tone={STATUS_TONE[row.status]}>{t(row.status)}</Pill>
      </div>
      {row.reason ? <p className="m-0 text-[12.5px] text-muted">{row.reason}</p> : null}
      <p className="m-0 flex flex-wrap gap-x-3 text-[12px] text-muted">
        <span>{t('Filed')} <Instant value={row.createdAt} /></span>
        {row.reviewedAt ? <span>{t('Reviewed')} <Instant value={row.reviewedAt} /></span> : null}
      </p>
      {moves.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border/60 pt-2">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={1} maxLength={2000} placeholder={t('Review note (optional)')} aria-label={t('Review note (optional)')} />
          <div className="flex gap-2">
            {moves.includes('approved') ? (
              <Button size="sm" onClick={() => void review('approved')} disabled={busy}>
                {t('Approve')}
              </Button>
            ) : null}
            {moves.includes('rejected') ? (
              <Button size="sm" variant="outline" onClick={() => void review('rejected')} disabled={busy}>
                {t('Reject')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
