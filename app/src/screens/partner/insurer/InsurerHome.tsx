import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardHeader } from '@/components/ui/Card'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadGate, ReviewStatusChip, useInsurerGrants, useInsurerLoad } from './shared'

/** The insurer's dashboard (INSHome), shown on `/partner` above the
 *  foundation's account and workshop-link panels through `KIND_HOMES`.
 *
 *  Every figure is the server's: the open counts, the five claims that need a
 *  person next (oldest deadline first), and this month's decided claims. The
 *  averages are null when nothing backs them and are then shown as a dash,
 *  never as zero. A member whose role cannot read claims (a surveyor, or
 *  finance) gets the permission state from the same gate every screen uses. */
export function InsurerHome() {
  const grants = useInsurerGrants()
  return grants.has('e') ? <HomeBoard /> : null
}

function HomeBoard() {
  const { t, language } = usePreferences()
  const loader = useInsurerLoad((api) => api.home())

  return (
    <LoadGate loader={loader}>
      {(home) => (
        <div className="flex flex-col gap-4">
          <section aria-label={t('Claims today')} className="grid grid-cols-2 gap-4 desktop:grid-cols-4">
            <KpiCard label={t('Open claims')} labelEn="Open claims" value={home.counts.open} icon="ClipboardList" to="/partner/insurer/claims" />
            <KpiCard
              label={t('Due today')}
              labelEn="Due today"
              value={home.counts.dueToday}
              tone={home.counts.dueToday > 0 ? 'attention' : 'default'}
              icon="Clock"
              to="/partner/insurer/claims"
            />
            <KpiCard label={t('Awaiting a survey')} labelEn="Awaiting a survey" value={home.counts.awaitingSurvey} icon="ClipboardCheck" to="/partner/insurer/surveys" />
            <KpiCard label={t('Ready to pay')} labelEn="Ready to pay" value={home.counts.readyToPay} icon="Wallet" to="/partner/insurer/payments" />
          </section>

          <div className="grid grid-cols-1 gap-4 desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card padded className="flex flex-col gap-3">
              <CardHeader icon="Bell" title={t('Needs you next')} />
              {home.attention.length === 0 ? (
                <PartnerEmpty icon="CircleCheck" title={t('Nothing is waiting for a decision')} />
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {home.attention.map((claim) => (
                    <li key={claim.id}>
                      <Link
                        to={`/partner/insurer/claim?id=${claim.id}`}
                        className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-md px-2 py-2 text-body no-underline hover:bg-row-hover"
                      >
                        <span className="flex flex-col">
                          <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                            {claim.claimRef}
                          </span>
                          <span className="text-xs text-muted">
                            {claim.workshopName}
                            {claim.dueAt ? ` · ${formatDate(claim.dueAt, language, DATE_TIME)}` : ''}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          <Money halalas={claim.estimateHalalas} className="text-sm" />
                          <ReviewStatusChip status={claim.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padded className="flex flex-col gap-3">
              <CardHeader icon="TrendingUp" title={t('This month')} />
              <dl className="m-0 flex flex-col gap-2 text-sm">
                <Row label={t('Claims received')} value={home.month.claims} />
                <Row label={t('Decided')} value={home.month.decided} />
                <Row
                  label={t('Average time to decide')}
                  value={home.month.averageDecisionHours === null ? '-' : `${home.month.averageDecisionHours} ${t('hours')}`}
                />
                <Row
                  label={t('Average approved')}
                  value={home.month.averageApprovedHalalas === null ? '-' : <Money halalas={home.month.averageApprovedHalalas} />}
                />
                <Row label={t('Saved by review')} value={<Money halalas={home.month.savedHalalas} />} />
                <Row label={t('Workshops in your network')} value={home.networkSize} />
              </dl>
            </Card>
          </div>
        </div>
      )}
    </LoadGate>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 font-semibold text-heading">{value}</dd>
    </div>
  )
}
