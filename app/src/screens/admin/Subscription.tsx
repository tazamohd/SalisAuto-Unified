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
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { formatSar } from '@/components/ui/Money'
import {
  RepositoryError,
  subscriptionApi,
  type SaasPlanRow,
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
 *  (`server/src/routes/subscription.ts`) serve it, and since 0146 they also
 *  serve the plan catalogue `saas_plans` shipped empty with (0088): the four
 *  tiers derived in `docs/24_COMMERCIAL_FINANCIAL/PLAN_CATALOGUE.md`, with
 *  their prices, their branch and user ceilings and the modules each one
 *  includes. So this screen shows the org's current plan
 *  (`organizations.plan`), what the catalogue offers, and the org's own filed
 *  requests to change it.
 *
 *  Still nothing invented. A tier with no price renders "Price on request"
 *  rather than a number, because `isQuoteOnly` says it is quoted; a tier with
 *  no ceiling renders "Unlimited" only when `limitBasis` says so, and "By
 *  agreement" or "Not stated" for the other two kinds of absence 0088's null
 *  used to conflate. `direction` is still the requester's own call, not a
 *  computed one: the catalogue has a `sortOrder`, but a tenant may move
 *  between tiers for reasons that are not a rank.
 *
 *  The module list on each card is **what the tier includes commercially**, not
 *  what this user may open: access is decided by `requirePermission(...)`
 *  against the RBAC matrix and nothing reads a plan before serving a route
 *  (PLAN_CATALOGUE.md §8.4). The card says so, so nobody reads a count of 23
 *  as a promise about their own menu.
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

  const { plan, requests } = overview.data
  /* An API older than 0146 serves no catalogue at all, and a deployment whose
   * catalogue is empty serves an empty one. Both render the rest of the screen
   * rather than nothing: the plan a tenant is on and the requests it has filed
   * do not depend on the price list. */
  const plans = overview.data.plans ?? []

  const planCard = (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
          <Icon name="CreditCard" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Current Plan')}</h2>
      </div>
      <p className="font-mono text-lg font-semibold capitalize text-heading">{plan}</p>
    </Card>
  )

  const plansCard = plans.length > 0 ? (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
          <Icon name="Layers" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Available Plans')}</h2>
      </div>
      <p className="mb-4 text-[11px] text-muted">
        {t('Prices exclude 15% VAT. Module access is set by your roles and permissions, not by this list.')}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {plans.map((row) => (
          <PlanCard
            key={row.id}
            row={row}
            current={row.code === plan}
            canRequest={canRequest}
            onChoose={() => {
              setToPlan(row.code)
              setDirection('upgrade')
            }}
            t={t}
            language={language}
          />
        ))}
      </div>
    </Card>
  ) : null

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
      {plansCard}
      {requestForm}
      {historyCard}
    </div>
  )
}

/** What a missing ceiling means — `limitBasis` is the column that says, so the
 *  screen never has to guess that a null means unlimited (it usually does not). */
function ceiling(
  value: number | null,
  basis: SaasPlanRow['limitBasis'],
  t: (s: string) => string,
): string {
  if (value != null) return String(value)
  if (basis === 'unlimited') return t('Unlimited')
  if (basis === 'negotiated') return t('By agreement')
  return t('Not stated')
}

function PlanCard({
  row,
  current,
  canRequest,
  onChoose,
  t,
  language,
}: {
  row: SaasPlanRow
  current: boolean
  canRequest: boolean
  onChoose: () => void
  t: (s: string) => string
  language: string
}) {
  const name = language === 'ar' && row.nameAr ? row.nameAr : row.name
  const description = language === 'ar' && row.descriptionAr ? row.descriptionAr : row.description
  /* The column holds the full twelve-month amount, so the per-month figure
   * beside it is divided here rather than stored twice. */
  const annualPerMonth = row.annualPriceHalalas != null ? row.annualPriceHalalas / 12 / 100 : null

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4',
        current ? 'border-salis-blue bg-tint-blue' : 'border-border/60',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-heading">{name}</p>
          <p className="font-mono text-[11px] text-muted" dir="ltr" translate="no">{row.code}</p>
        </div>
        {current ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Current plan')}</Badge>
        ) : null}
      </div>

      {row.isQuoteOnly || row.monthlyPriceHalalas == null ? (
        <p className="text-sm font-semibold text-heading">{t('Price on request')}</p>
      ) : (
        <div>
          <p className="text-lg font-semibold text-heading">
            <span dir="ltr" className="font-mono">{formatSar(row.monthlyPriceHalalas / 100, { decimals: 0 })}</span>{' '}
            <span className="text-[11px] font-normal text-muted">{t('per month')}</span>
          </p>
          {annualPerMonth != null ? (
            <p className="text-[11px] text-muted">
              <span dir="ltr" className="font-mono">{formatSar(annualPerMonth, { decimals: 0 })}</span>{' '}
              {t('per month, billed annually')}
            </p>
          ) : null}
        </div>
      )}

      {description ? <p className="text-[12px] leading-relaxed text-body">{description}</p> : null}

      <dl className="grid grid-cols-3 gap-2 text-[11px]">
        <div>
          <dt className="text-muted">{t('Branches')}</dt>
          <dd className="font-semibold text-heading">{ceiling(row.maxBranches, row.limitBasis, t)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('Users')}</dt>
          <dd className="font-semibold text-heading">{ceiling(row.maxUsers, row.limitBasis, t)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('Included modules')}</dt>
          <dd className="font-semibold text-heading">{row.modules.length}</dd>
        </div>
      </dl>

      {canRequest && !current ? (
        <Button variant="outline" onClick={onChoose} className="justify-self-start">
          {row.isQuoteOnly ? t('Request a quote') : t('Request this plan')}
        </Button>
      ) : null}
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
