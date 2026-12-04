import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { StatusBadge } from '@/components/ui/Badge'
import { formatSar } from '@/components/ui/Money'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type CustomerSummary } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage, sarFrom } from '../portal-live'

/* Portal Dashboard (BLK-013 wave 2, pack AE).
 *
 * Was an honest gap because it was pictured as a cross-portal activity feed
 * nobody owns. It is the customer portal's overview, read from
 * `GET /portal/customer/summary`: the signed-in customer's own jobs in the
 * workshop, estimates waiting for their approval, what they owe, their next
 * appointment and the service desk's latest replies. Every figure is counted
 * or summed by the server over the customer's own rows (`r_self`), money in
 * halalas with the one division here — never added up from a page. */
export function PortalDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const summary = useQuery<CustomerSummary>({
    queryKey: ['portal', 'customer', 'summary'],
    queryFn: () => portalApi!.customerSummary(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="LayoutDashboard" title={t('Portal Dashboard')} subtitle={t('Your vehicles, visits and balance at a glance')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/customer/summary" />)
  if (summary.isError) return frame(<PortalLoadError error={summary.error} onRetry={() => void summary.refetch()} />)
  if (summary.isLoading || !summary.data) return frame(<Loading />)

  const { counts, jobs, nextAppointment, latestReplies } = summary.data
  /* A phone card loses a step of padding, and the replies card ends in the
   * way to answer them — a full-width action within reach of a thumb. */
  const card = isMobile ? 'rounded-2xl p-4 shadow-sm' : 'rounded-2xl p-6 shadow-sm'
  const kpis = [
    { label: t('In the workshop'), value: String(counts.activeJobs), icon: 'Wrench', tone: TONES.blue },
    { label: t('Ready for collection'), value: String(counts.readyJobs), icon: 'CheckCircle', tone: TONES.bright },
    { label: t('Estimates awaiting you'), value: String(counts.estimatesAwaiting), icon: 'FileText', tone: TONES.orange },
    { label: t('Outstanding balance'), value: formatSar(sarFrom(counts.outstandingHalalas)), icon: 'Wallet', tone: TONES.navy, mono: true },
  ]

  return frame(
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
        ))}
      </div>

      <div className={isMobile ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-2'}>
        <Card className={card}>
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="Car" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Your jobs')}</h2>
          </div>
          {jobs.length === 0 ? (
            <EmptyState icon="Car" title={t('Nothing in the workshop')} description={t('Jobs on your vehicles appear here while the workshop is working on them.')} />
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0">
              {jobs.map((job) => (
                <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-semibold text-heading">{job.vehicle}</p>
                    <p className="m-0 font-mono text-[12px] text-muted" dir="ltr">{job.code}</p>
                  </div>
                  <StatusBadge value={job.status} label={t(job.status)} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className={isMobile ? 'flex flex-col gap-4' : 'flex flex-col gap-6'}>
          <Card className={card}>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="CalendarClock" size={16} /></span>
              <h2 className="text-sm font-semibold text-heading">{t('Next appointment')}</h2>
            </div>
            {nextAppointment ? (
              <p className="m-0 text-sm text-heading">
                {nextAppointment.service ?? t('Service')}{' '}
                <span dir="ltr" className="font-mono text-[13px] text-body">{nextAppointment.date} · {nextAppointment.time}</span>
              </p>
            ) : (
              <p className="m-0 text-[13px] text-muted">{t('No upcoming appointments')}</p>
            )}
            {counts.upcomingAppointments > 1 ? (
              <p className="mb-0 mt-2 text-[12.5px] text-muted">
                {t('Upcoming appointments')}: <span dir="ltr" className="font-mono">{counts.upcomingAppointments}</span>
              </p>
            ) : null}
            {counts.estimatesAwaiting > 0 ? (
              <p className="mb-0 mt-2 text-[12.5px] text-muted">
                {t('Estimates awaiting your approval total')}{' '}
                <span dir="ltr" className="font-mono text-body">{formatSar(sarFrom(counts.estimatesAwaitingHalalas))}</span>
              </p>
            ) : null}
          </Card>

          <Card className={card}>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex rounded-lg bg-tint-orange p-1.5 text-salis-orange" aria-hidden><Icon name="MessageSquare" size={16} /></span>
              <h2 className="text-sm font-semibold text-heading">{t('Latest replies from the workshop')}</h2>
            </div>
            {latestReplies.length === 0 ? (
              <p className="m-0 text-[13px] text-muted">{t('No replies yet.')}</p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {latestReplies.map((m) => (
                  <li key={m.id} className="rounded-xl bg-inset px-3 py-2 text-[13px] text-heading">
                    <p className="m-0 text-[11px] font-semibold text-muted">{m.authorName}</p>
                    <p className="m-0 whitespace-pre-wrap">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
            {isMobile ? (
              <Button className="mt-4 w-full" variant="outline" onClick={() => navigate('/portal-communications')}>
                <Icon name="Send" size={15} />
                {t('Write to the workshop')}
              </Button>
            ) : null}
          </Card>
        </div>
      </div>
    </>,
  )
}
