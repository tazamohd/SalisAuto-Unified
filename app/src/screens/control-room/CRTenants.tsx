import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type { CrTenantDirectory, CrTenantDirectoryRow } from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useCrTenantDirectory, useCrTenantsActions } from './data'
import { crHref } from './nav'
import { CrFilterCards, CrLinkRow, CrPanel, CrRecordRow, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, tenantFlagTone, useCrText, useCrTenantsText } from './text'

type TenantsFilter = 'all' | 'trial' | 'at_risk' | 'enterprise'

const DAY_MS = 24 * 60 * 60_000
const numbers = (n: number) => n.toLocaleString('en-US')

const sameDay = (iso: string | null, now: Date) => {
  if (!iso) return false
  const d = new Date(iso)
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

/** «المنشآت» — every tenant workshop on the platform (CRTenants.Web / .iOS):
 *  its plan, its health and what it needs, one line each.
 *
 *  The four cards filter the list. A line's title opens the tenant; its one
 *  action (give an at-risk tenant to customer success, log the call to a
 *  trial) turns into its outcome in place and raises the toast with Undo. The
 *  suggestion distributes every at-risk tenant nobody follows up yet.
 *
 *  Live, the list is `GET /platform/organizations`: the stage, health and
 *  follow-up figures it does not serve are left out rather than guessed, and
 *  so are the cards and actions built on them. The search box in the top bar
 *  lands here with `?q=`. */
export function CRTenants() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const directory = useCrTenantDirectory(q)

  if (directory.isPending) {
    return (
      <>
        <TenantsHeader q={q} />
        <Card className="p-6">
          <Loading label={t('Reading the tenants…')} />
        </Card>
      </>
    )
  }

  if (directory.isError) {
    return (
      <>
        <TenantsHeader q={q} />
        <Card className="p-4">
          {isNotServed(directory.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the tenant directory yet')}
              description={t('Tenants are read from the platform API. Nothing is shown here rather than invented tenants.')}
            />
          ) : (
            <ErrorState title={t('Could not read the tenants')} onRetry={() => void directory.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <TenantsBody data={directory.data} q={q} />
}

function TenantsHeader({ q, count }: { q: string; count?: number }) {
  const { t } = usePreferences()
  const lead =
    count === undefined
      ? t('Health, usage and subscription for each tenant')
      : fill(t('{count} tenants · health, usage and subscription for each'), { count: numbers(count) })
  return (
    <PageHeader
      title={t('Tenants')}
      titleEn="Tenants"
      subtitle={q ? `${lead} · ${fill(t('Results for «{q}»'), { q })}` : lead}
    />
  )
}

function TenantsBody({ data, q }: { data: CrTenantDirectory; q: string }) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrTenantsText()
  const say = useUndoToast()
  const { assignSuccess, logCall } = useCrTenantsActions()
  const [filter, setFilter] = useState<TenantsFilter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [bulkDone, setBulkDone] = useState(false)

  /* The follow-up actions exist in the demo store only; the live server has no
   * route for them, so they are not offered there. */
  const canAct = controlRoomApi.mode === 'demo'
  const now = new Date()
  const owner = data.successOwner
  const ownerName = owner ? text.firstName(owner) : ''

  const cards = [
    { key: 'all' as const, label: t('All'), value: numbers(data.counts.all) },
    data.counts.trial !== null ? { key: 'trial' as const, label: t('Trial'), value: numbers(data.counts.trial) } : null,
    data.counts.atRisk !== null
      ? { key: 'at_risk' as const, label: t('At risk of cancelling'), value: numbers(data.counts.atRisk), attention: true }
      : null,
    /* The card's «مؤسسات» is plural — not the plan name 'Enterprise'. */
    data.counts.enterprise !== null ? { key: 'enterprise' as const, label: t('Enterprises'), value: numbers(data.counts.enterprise) } : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null)

  const shown = data.rows.filter((row) => {
    if (filter === 'trial') return row.health?.stage === 'trial'
    if (filter === 'at_risk') return row.atRisk
    if (filter === 'enterprise') return row.tenant.plan === 'enterprise'
    return true
  })

  const run = async (row: CrTenantDirectoryRow, act: () => Promise<{ undo: () => Promise<void> }>, outcome: string) => {
    setBusy(row.tenant.id)
    try {
      const done = await act()
      say(`${text.name(row.tenant)} · ${outcome}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const distribute = async () => {
    const ids = data.atRiskUnassigned
    try {
      const done = await assignSuccess.mutateAsync(ids)
      setBulkDone(true)
      say(fill(t('{count} tenants distributed to {name}'), { count: ids.length, name: ownerName }), async () => {
        await done.undo()
        setBulkDone(false)
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  function describe(row: CrTenantDirectoryRow): CrActionRowProps {
    const { tenant, health } = row
    const branches =
      tenant.branches === null ? null : tenant.branches === 1 ? t('One branch') : fill(t('{count} branches'), { count: tenant.branches })
    const place = health?.region ? text.name({ name: health.region, nameAr: health.regionAr }) : text.name({ name: tenant.city ?? '', nameAr: tenant.cityAr })
    const signal = (): string | null => {
      if (health?.stage === 'pending') return t('Subscription request · awaiting authorization')
      if (health?.stage === 'trial' && health.trialEndsAt) {
        const days = Math.max(0, Math.ceil((Date.parse(health.trialEndsAt) - now.getTime()) / DAY_MS))
        return `${fill(t('{days} days left'), { days })} · ${fill(t('{count} job cards'), { count: numbers(health.jobCardsThisMonth) })}`
      }
      if (row.atRisk) {
        /* An at-risk line shows every signal it has, the way the board does:
         * «لا دخول منذ 12 يوماً · دفع فاشل 3 مرات». */
        const signals = [
          tenant.lastActiveAt
            ? fill(t('No sign-in for {days} days'), { days: Math.floor((now.getTime() - Date.parse(tenant.lastActiveAt)) / DAY_MS) })
            : null,
          health && health.failedPayments > 0 ? fill(t('Payment failed {count} times'), { count: health.failedPayments }) : null,
        ].filter(Boolean)
        if (signals.length) return signals.join(' · ')
      }
      if (health && health.failedPayments > 0) return fill(t('Payment failed {count} times'), { count: health.failedPayments })
      if (row.openP1) return t('P1 ticket open')
      if (health?.incidentId) return t('Affected by the open incident')
      if (health?.healthScore !== null && health?.healthScore !== undefined) return fill(t('Health {score}'), { score: health.healthScore })
      return null
    }

    const paying = !health || health.stage === 'active'
    const base: CrActionRowProps = {
      title: text.name(tenant),
      subtitle: [text.plan(tenant.plan), branches, place || null, signal()].filter(Boolean).join(' · '),
      chip: row.flag ? { label: words.flag(row.flag), tone: tenantFlagTone(row.flag) } : undefined,
      value: paying && tenant.mrrHalalas !== null ? formatHalalas(tenant.mrrHalalas, { bare: true }) : undefined,
    }

    if (row.atRisk && health) {
      const holder = data.staff.find((s) => s.id === health.successOwnerId)
      if (holder) return { ...base, outcome: fill(t('Assigned to {name}'), { name: text.firstName(holder) }) }
      if (!canAct || !owner) return base
      const outcome = fill(t('Assigned to {name}'), { name: ownerName })
      return {
        ...base,
        action: {
          label: t('Assign to customer success'),
          busy: busy === tenant.id,
          onClick: () => void run(row, () => assignSuccess.mutateAsync([tenant.id]), outcome),
        },
      }
    }

    if (health?.stage === 'trial') {
      /* Not the call-centre's 'Call logged' («تم تسجيل المكالمة»): the board
       * writes «اتصال» on the button and «سُجّلت المكالمة» as the outcome. */
      if (sameDay(health.lastCallAt, now)) return { ...base, outcome: t('The call was logged') }
      if (!canAct) return base
      return {
        ...base,
        action: {
          label: t('Call the workshop'),
          busy: busy === tenant.id,
          onClick: () => void run(row, () => logCall.mutateAsync(tenant.id), t('The call was logged')),
        },
      }
    }
    return base
  }

  const suggestion: ReactNode =
    canAct && owner && data.atRiskUnassigned.length > 0 && !suggestionDismissed ? (
      <AiSuggestionCard
        action={bulkDone ? undefined : { label: fill(t('Distribute {count}'), { count: data.atRiskUnassigned.length }), onClick: () => void distribute() }}
        onDismiss={() => setSuggestionDismissed(true)}
      >
        <span className="flex flex-col gap-1">
          <span>
            {fill(t('{count} tenants at risk of cancelling. Distribute them to customer success with the reason for each.'), {
              count: data.atRiskUnassigned.length,
            })}
          </span>
          {bulkDone ? (
            <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
              <Icon name="Check" size={16} />
              {t('Done')}
            </span>
          ) : null}
        </span>
      </AiSuggestionCard>
    ) : null

  /* «افتح» — the board's quick-open link to the first tenant's full profile. */
  const open = (() => {
    const first = data.rows[0]
    if (!first) return null
    const to = crHref('tenant', first.tenant.id)
    return to ? { to, tenant: first.tenant } : null
  })()

  return (
    <>
      <TenantsHeader q={q} count={data.counts.all} />

      {cards.length > 1 ? <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} /> : null}

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {suggestion}
          <CrPanel title={t('Tenants')}>
            {shown.length ? (
              shown.map((row) => <CrRecordRow key={row.tenant.id} to={crHref('tenant', row.tenant.id)} {...describe(row)} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">
                {q ? t('No tenant matches this search.') : t('Nothing here right now.')}
              </p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          {data.plans.length ? (
            <CrPanel title={t('Plans')}>
              {data.plans.map((p) => (
                <CrStatRow
                  key={p.plan}
                  label={p.monthlyHalalas !== null ? `${text.plan(p.plan)} · ${formatHalalas(p.monthlyHalalas, { bare: true })}` : text.plan(p.plan)}
                  value={numbers(p.tenants)}
                  mono
                />
              ))}
            </CrPanel>
          ) : null}

          {data.month ? (
            <CrPanel title={t('This month')}>
              <CrStatRow label={t('New tenants')} value={numbers(data.month.joined)} mono />
              <CrStatRow label={t('Cancelled their subscription')} value={numbers(data.month.cancelled)} mono />
              <CrStatRow
                label={t('Net monthly change')}
                value={`${data.month.netMrrChangeHalalas > 0 ? '+' : ''}${formatHalalas(data.month.netMrrChangeHalalas, { bare: true })}`}
                mono
              />
            </CrPanel>
          ) : null}

          {open ? (
            <CrPanel title={t('Quick open')}>
              <CrLinkRow to={open.to} title={text.name(open.tenant)} caption={t('Full tenant profile')} />
            </CrPanel>
          ) : null}
        </div>
      </div>
    </>
  )
}
