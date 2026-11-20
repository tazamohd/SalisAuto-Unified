import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  RepositoryError,
  subscriptionApi,
  subscriptionPlanLabel,
  type SubscriptionOverview,
  type SubscriptionRequestRow,
} from '@/data/repository'

const SUBSCRIPTION_KEY = ['subscription'] as const

/* Only the four brand hues (blue/orange/navy/slate) — green/red/yellow are
 * forbidden brand-wide (README §7). The same palette `ExpensesManagement.tsx`
 * uses for its own pending/approved/rejected trio. */
const STATUS_STYLE: Record<string, readonly [string, string]> = {
  pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  approved: ['var(--tint-blue)', 'var(--salis-blue)'],
  rejected: ['var(--tint-neutral)', 'var(--text-muted)'],
}

/** This screen was MOCK_ONLY (BLK-004): the plan name, billing amount,
 *  billing dates and usage stats ("8 / 15 Users", "4.2 / 20 GB Storage")
 *  were hardcoded fixture data, disclosed as "simulated demo data" but
 *  rendered either way. Nothing in the repository backed any of it, so it
 *  was converted to an honest GAP state (BLK-013) naming the one collection
 *  that could: `subscription_requests` — a complete review workflow
 *  (`from_plan`/`to_plan`/`direction`/`status`/`reviewed_at`/`effective_at`),
 *  real and RLS-scoped, but with zero routes reading or writing it.
 *
 *  `GET /subscription` / `POST /subscription/requests`
 *  (`server/src/routes/subscription.ts`) now serve it. There is still no
 *  plan catalogue anywhere in the schema — no price list, no per-plan seat
 *  or storage limit, no billing amount — so this shows only what is real:
 *  the org's current plan (`organizations.plan`) and its own filed requests
 *  to change it. `direction` is the requester's own call, not a computed
 *  one: no plan ranking exists to derive "upgrade" vs "downgrade" from.
 *
 *  Filing a request is gated on `settings:c` — an owner or superadmin may
 *  file one, a manager may view but not (`owner:vcedax`, `manager:ve`,
 *  `superadmin:vcedax`, matching the registry's own permissions for this
 *  screen). Reviewing a filed request — approving or rejecting it — is
 *  deliberately not built here: that is a platform decision, not one a
 *  tenant makes about itself, and belongs with the `Organizations`/
 *  `SuperAdmin` screens this table's RLS policy already carves out for
 *  (`project-control/BLK013_SCOPE.md`), which have no screen yet either. */
export function Subscription() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canRequest = can('settings', 'c')

  const overview = useQuery<SubscriptionOverview>({
    queryKey: SUBSCRIPTION_KEY,
    queryFn: () => subscriptionApi!.overview(),
    enabled: subscriptionApi !== null,
  })

  const [toPlan, setToPlan] = useState('')
  const [direction, setDirection] = useState<'upgrade' | 'downgrade'>('upgrade')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    if (!subscriptionApi || !toPlan.trim()) return
    setSubmitting(true)
    try {
      await subscriptionApi.requestChange({
        toPlan: toPlan.trim(),
        direction,
        reason: reason.trim() || undefined,
      })
      setToPlan('')
      setReason('')
      setDirection('upgrade')
      void client.invalidateQueries({ queryKey: SUBSCRIPTION_KEY })
      toast.show({ title: t('Subscription request submitted') })
    } catch (cause) {
      toast.show({
        title: t('Could not submit the request'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const header = (
    <>
      {isMobile ? (
        <MobilePageHeader icon="CreditCard" title={t('Subscription')} />
      ) : (
        <PageHeader icon="CreditCard" title={t('Subscription')} subtitle={t('Tenant subscription & billing')} />
      )}
    </>
  )

  if (subscriptionApi === null) {
    return (
      <div className={isMobile ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none' : 'flex max-w-[800px] animate-fade-up flex-col gap-6 motion-reduce:animate-none'}>
        {header}
        <Card className="p-5">
          <EmptyState
            icon="CreditCard"
            title={t('Subscription has no data source yet')}
            description={t(
              'Plan, billing schedule and usage limits have no collection this API serves. Nothing is shown here rather than invented billing data.',
            )}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">subscription</span>
          </p>
        </Card>
      </div>
    )
  }

  if (overview.isLoading) {
    return (
      <div className={isMobile ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none' : 'flex max-w-[800px] animate-fade-up flex-col gap-6 motion-reduce:animate-none'}>
        {header}
        <Card className="p-6"><Loading label={t('Reading the subscription…')} /></Card>
      </div>
    )
  }

  if (overview.error || !overview.data) {
    return (
      <div className={isMobile ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none' : 'flex max-w-[800px] animate-fade-up flex-col gap-6 motion-reduce:animate-none'}>
        {header}
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the subscription')}
            description={overview.error?.message}
            onRetry={() => void overview.refetch()}
          />
        </Card>
      </div>
    )
  }

  const { requests } = overview.data

  const planCard = (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
          <Icon name="CreditCard" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Current Plan')}</h2>
      </div>
      <p className="text-lg font-semibold text-heading">{subscriptionPlanLabel(overview.data, language)}</p>
    </Card>
  )

  const requestForm = canRequest ? (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
          <Icon name="Send" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Request a Plan Change')}</h2>
      </div>
      <div className="grid gap-3">
        <div className="flex gap-3">
          <Input
            value={toPlan}
            onChange={(event) => setToPlan(event.target.value)}
            placeholder={t('Target plan')}
            aria-label={t('Target plan')}
            inputSize="sm"
            className="flex-1"
            maxLength={40}
          />
          <Select
            value={direction}
            onChange={(event) => setDirection(event.target.value as 'upgrade' | 'downgrade')}
            aria-label={t('Direction')}
          >
            <option value="upgrade">{t('Upgrade')}</option>
            <option value="downgrade">{t('Downgrade')}</option>
          </Select>
        </div>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={t('Reason (optional)')}
          aria-label={t('Reason')}
          rows={2}
          maxLength={2000}
        />
        <Button onClick={() => void submit()} disabled={!toPlan.trim() || submitting} className="justify-self-start">
          {submitting ? <Loading inline label={t('Submitting…')} /> : t('Submit Request')}
        </Button>
      </div>
    </Card>
  ) : null

  const historyCard = (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
          <Icon name="History" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Request History')}</h2>
      </div>
      {requests.length === 0 ? (
        <p className="text-[13px] text-muted">{t('No subscription requests filed yet.')}</p>
      ) : isMobile ? (
        <div className="grid gap-2">
          {requests.map((row) => (
            <MobileCard key={row.id}>
              <MobileCardHeader
                title={`${row.fromPlan} → ${row.toPlan}`}
                trailing={<StatusPill status={row.status} t={t} />}
              />
              <MobileCardRow label={t('Direction')} value={t(row.direction === 'upgrade' ? 'Upgrade' : 'Downgrade')} />
              {row.reason ? <MobileCardRow label={t('Reason')} value={row.reason} /> : null}
            </MobileCard>
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          {requests.map((row) => (
            <RequestRow key={row.id} row={row} t={t} />
          ))}
        </div>
      )}
    </Card>
  )

  return (
    <div className={isMobile ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none' : 'flex max-w-[800px] animate-fade-up flex-col gap-6 motion-reduce:animate-none'}>
      {header}
      {planCard}
      {requestForm}
      {historyCard}
    </div>
  )
}

function StatusPill({ status, t }: { status: string; t: (s: string) => string }) {
  const [bg, fg] = STATUS_STYLE[status] ?? STATUS_STYLE.pending
  return (
    <Badge background={bg} color={fg}>
      {t(status)}
    </Badge>
  )
}

function RequestRow({ row, t }: { row: SubscriptionRequestRow; t: (s: string) => string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
      <div>
        <p className="text-sm font-medium text-heading">
          <span dir="ltr">{row.fromPlan} → {row.toPlan}</span>{' '}
          <span className="text-xs font-normal text-muted">
            ({t(row.direction === 'upgrade' ? 'Upgrade' : 'Downgrade')})
          </span>
        </p>
        {row.reason ? <p className="mt-0.5 text-xs text-muted">{row.reason}</p> : null}
      </div>
      <StatusPill status={row.status} t={t} />
    </div>
  )
}
