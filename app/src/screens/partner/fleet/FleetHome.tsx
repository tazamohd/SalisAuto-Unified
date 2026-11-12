import { Link } from 'react-router'
import type { FleetAttention, FleetOverview } from '@contract'
import { Card, CardHeader } from '@/components/ui/Card'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { usePreferences } from '@/providers/PreferencesProvider'
import { FleetBoundary, useFleetLoad } from './shared'

/** The fleet's home board (`FLTHome`), shown above the foundation's account and
 *  workshop panels on `/partner`.
 *
 *  Everything on it is read from `GET /partner/fleet/overview`: the fleet's own
 *  registry, plus what the linked workshops hold for it (open job cards,
 *  estimates sent for approval, invoices). A figure the member has no grant to
 *  see arrives as null and is left off — never drawn as zero. */

const DOCUMENT_LABEL = {
  registration: 'Registration',
  insurance: 'Insurance',
  inspection: 'Periodic inspection',
} as const

function useAttentionText() {
  const { t } = usePreferences()
  return (a: FleetAttention): { sentence: string; to: string; action: string } => {
    switch (a.kind) {
      case 'approval':
        return { sentence: `${a.workshopName ?? ''}`, to: '/partner/fleet/approvals', action: t('Review') }
      case 'workshop':
        return { sentence: `${t('At')} ${a.workshopName ?? ''}`, to: '/partner/fleet/vehicles', action: t('Open') }
      case 'service': {
        const km = a.km ?? 0
        return {
          sentence: km < 0 ? `${t('Service overdue by')} ${Math.abs(km).toLocaleString('en-US')} ${t('km')}` : `${t('Service due in')} ${km.toLocaleString('en-US')} ${t('km')}`,
          to: '/partner/fleet/request',
          action: t('Book'),
        }
      }
      case 'document': {
        const days = a.days ?? 0
        const name = a.document ? t(DOCUMENT_LABEL[a.document]) : ''
        return {
          sentence: days < 0 ? `${name} · ${t('expired')} ${Math.abs(days)} ${t('days ago')}` : `${name} · ${t('expires in')} ${days} ${t('days')}`,
          to: '/partner/fleet/vehicles',
          action: t('Open'),
        }
      }
    }
  }
}

function Overview({ data }: { data: FleetOverview }) {
  const { t } = usePreferences()
  const text = useAttentionText()
  const budget = data.monthlyBudgetHalalas
  const spent = data.spentThisMonthHalalas
  const pct = budget && spent !== null ? Math.min(100, Math.round((spent / budget) * 100)) : null
  const over = budget !== null && spent !== null && spent > budget

  return (
    <div className="flex flex-col gap-4">
      <KpiGrid label="Fleet summary">
        <KpiCard label={t('Vehicles')} labelEn="Vehicles" value={data.vehicles} icon="Car" to="/partner/fleet/vehicles" />
        <KpiCard label={t('In the workshop')} labelEn="In the workshop" value={data.inWorkshop} icon="Wrench" />
        {data.pendingApprovals !== null ? (
          <KpiCard
            label={t('Waiting for your approval')}
            labelEn="Waiting for your approval"
            value={data.pendingApprovals}
            tone={data.pendingApprovals > 0 ? 'attention' : 'default'}
            icon="CheckCircle"
            to="/partner/fleet/approvals"
          />
        ) : null}
        <KpiCard
          label={t('Service due')}
          labelEn="Service due"
          value={data.serviceDue}
          tone={data.serviceDue > 0 ? 'attention' : 'default'}
          icon="CalendarClock"
        />
        <KpiCard
          label={t('Documents expiring')}
          labelEn="Documents expiring"
          value={data.documentsExpiring}
          tone={data.documentsExpiring > 0 ? 'attention' : 'default'}
          icon="FileText"
        />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card padded className="flex flex-col gap-3 lg:col-span-2">
          <CardHeader icon="ClipboardList" title={t('Needs your attention')} />
          {data.attention.length === 0 ? (
            <PartnerEmpty icon="CheckCircle" title={t('Nothing needs you right now')} description={t('Approvals, services and documents that need you appear here.')} />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {data.attention.map((a) => {
                const line = text(a)
                return (
                  <li key={`${a.kind}-${a.refId}-${a.document ?? ''}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold text-heading" dir="auto">{a.title}</span>
                      <span className="text-[13px] text-muted">
                        {line.sentence}
                        {a.amountHalalas !== null ? (
                          <>
                            {' · '}
                            <Money halalas={a.amountHalalas} />
                          </>
                        ) : null}
                      </span>
                    </span>
                    <Link to={line.to} className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm font-semibold text-heading hover:no-underline">
                      {line.action}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card padded className="flex flex-col gap-3">
          <CardHeader icon="Wallet" title={t('This month')} />
          {spent === null ? (
            <p className="text-sm text-muted">{t('Spending is shown to members who can approve estimates.')}</p>
          ) : (
            <>
              <p className="flex items-baseline gap-2">
                <Money halalas={spent} className="text-2xl font-bold text-heading" />
                {budget !== null ? (
                  <span className="text-sm text-muted">
                    {t('of')} <Money halalas={budget} />
                  </span>
                ) : null}
              </p>
              {pct !== null ? (
                <div
                  role="progressbar"
                  aria-label={t('Budget used')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  className="h-2 w-full overflow-hidden rounded-full bg-blue-tint"
                >
                  <div className={over ? 'h-full bg-salis-orange' : 'h-full bg-salis-blue'} style={{ inlineSize: `${pct}%` }} />
                </div>
              ) : (
                <p className="text-sm text-muted">{t('Set a monthly budget in Team and limits to see how much is used.')}</p>
              )}
              {over ? <p className="text-sm font-semibold text-orange-ink">{t('Over the monthly budget')}</p> : null}
            </>
          )}
          <div className="mt-auto flex flex-wrap gap-2 pt-2">
            <Link to="/partner/fleet/request" className="inline-flex h-11 items-center rounded-md bg-salis-orange px-4 font-action text-sm font-semibold text-on-orange hover:no-underline">
              {t('New service request')}
            </Link>
            <Link to="/partner/fleet/billing" className="inline-flex h-11 items-center rounded-md border border-border px-4 text-sm font-semibold text-heading hover:no-underline">
              {t('Invoices')}
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}

export function FleetHome() {
  const load = useFleetLoad((api) => api.fleetOverview())
  return <FleetBoundary load={load}>{(data) => <Overview data={data} />}</FleetBoundary>
}
