import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type CustomerReminders } from '@/data/repository'
import { LiveOnlyNotice, NotConfiguredNotice, NotTrackedNote, PortalLoadError, PortalPage } from '../portal-live'

/* Client Portal — Service Reminders (BLK-013 wave 2, pack AE).
 *
 * Was an honest gap: there is no reminders table, and inventing a schedule
 * would be fabrication. What *is* recorded is enough for two honest lists,
 * read from `GET /portal/customer/reminders`:
 *
 *   - the customer's own upcoming appointments (booked, not yet happened);
 *   - per vehicle of theirs, when the next service falls due — the last
 *     recorded service date plus the interval the workshop configures
 *     (`portal.serviceIntervalDays`, open decision D-050). Until the workshop
 *     sets it, the screen says so and shows no due date at all.
 *
 * Mileage-based reminders ("due at 45,000 km") are dropped, and the screen says
 * why: no odometer reading is recorded at each service to count from. */

const STATE_LABEL: Record<CustomerReminders['vehicles'][number]['state'], string> = {
  overdue: 'Overdue',
  upcoming: 'Due',
  no_service_recorded: 'No service recorded yet',
  not_configured: 'Not configured',
}

export function ClientPortalReminders() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const reminders = useQuery<CustomerReminders>({
    queryKey: ['portal', 'customer', 'reminders'],
    queryFn: () => portalApi!.customerReminders(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="Bell" title={t('Service Reminders')} subtitle={t('Upcoming maintenance schedule')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/customer/reminders" />)
  if (reminders.isError) return frame(<PortalLoadError error={reminders.error} onRetry={() => void reminders.refetch()} />)
  if (reminders.isLoading || !reminders.data) return frame(<Loading />)

  const data = reminders.data
  /* On a phone a reminder is a stacked card — what it is, then when and its
   * state on one line across the card — instead of a row that wraps
   * unpredictably at 390 px; the cards lose a step of padding. */
  const pad = isMobile ? 'p-4' : 'p-6'
  const row = isMobile
    ? 'flex flex-col items-stretch gap-2 rounded-lg border border-border p-3'
    : 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3'
  const meta = isMobile ? 'flex items-center justify-between gap-2' : 'flex items-center gap-2'

  return frame(
    <>
      <Card className={pad}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="CalendarClock" size={16} /></span>
          <h2 className="text-sm font-semibold text-heading">{t('Upcoming appointments')}</h2>
        </div>
        {data.appointments.length === 0 ? (
          <EmptyState icon="Calendar" title={t('No upcoming appointments')} description={t('Appointments you book with the workshop appear here until the day arrives.')} />
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {data.appointments.map((a) => (
              <li key={a.id} className={row}>
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-heading">{a.service ?? t('Service')}</p>
                  <p className="m-0 text-[13px] text-muted">
                    {a.vehicle ?? ''}{a.plate ? <span dir="ltr"> · {a.plate}</span> : null}
                  </p>
                </div>
                <div className={meta}>
                  <span dir="ltr" className="font-mono text-[13px] text-body">{a.date} · {a.time}</span>
                  <StatusBadge value={a.status} label={t(a.status)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className={pad}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-orange p-1.5 text-salis-orange" aria-hidden><Icon name="Wrench" size={16} /></span>
          <h2 className="text-sm font-semibold text-heading">{t('Service due')}</h2>
        </div>
        {data.intervalDays === null ? (
          <div className="mb-4">
            <NotConfiguredNotice title={t('Service intervals are not configured')} decision={data.decision} />
          </div>
        ) : (
          <p className="mb-4 mt-0 text-[13px] text-muted">
            {t('Next service is due this many days after the last recorded one:')}{' '}
            <span dir="ltr" className="font-mono text-body">{data.intervalDays}</span>
          </p>
        )}
        {data.vehicles.length === 0 ? (
          <EmptyState icon="Car" title={t('No vehicles on your account')} description={t('Vehicles the workshop records for you appear here.')} />
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {data.vehicles.map((v) => (
              <li key={v.id} className={row}>
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-heading">{v.makeModel}</p>
                  <p className="m-0 text-[13px] text-muted">
                    <span dir="ltr">{v.plate}</span>
                    {v.lastServiceOn ? (
                      <>
                        {' · '}{t('Last service')} <span dir="ltr" className="font-mono">{v.lastServiceOn}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className={meta}>
                  {v.dueOn ? <span dir="ltr" className="font-mono text-[13px] text-body">{v.dueOn}</span> : null}
                  <StatusBadge value={v.state === 'overdue' ? 'overdue' : v.state === 'upcoming' ? 'scheduled' : 'pending'} label={t(STATE_LABEL[v.state])} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <NotTrackedNote>
            {t('Reminders by mileage are not shown: no odometer reading is recorded at each service, so there is nothing to count the distance from.')}
          </NotTrackedNote>
        </div>
      </Card>
    </>,
  )
}
