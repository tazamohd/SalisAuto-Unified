/** Shared vehicle service history (Brief 4) — the page a buyer lands on from
 *  the link a vehicle's owner forwarded.
 *
 *  The link is minted by `POST /vehicles/:id/history-shares` as
 *  `VEHICLE_HISTORY_URL_BASE?token=…`, so this page reads the token from the
 *  query string, exactly as the approval page and the waiting-room board do.
 *  It lives at its own path (`/shared-vehicle-history`) because
 *  `/vehicle-history` is the staff timeline behind sign-in, and a buyer sent
 *  there would only ever see the login screen.
 *
 *  Read-only and unauthenticated. Everything shown comes from
 *  `GET /public/vehicle-history/:token`, whose shape the server builds from the
 *  owner's own switches: prices appear only when the share includes them, the
 *  garage's name only when the owner chose to name it. The page never hides a
 *  field the server sent and never fills one it did not.
 *
 *  The server answers 404 alike for an unknown, an expired and a revoked
 *  token, so the page has one message for all three rather than guessing
 *  which. Without an API there is no history to show, and the page says so. */
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { RepositoryError } from '@/data/repository'
import {
  sharedVehicleHistoryApi,
  type VehicleHistoryPublicView,
} from '@/data/repository/apis-vehicle-history'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

export function SharedVehicleHistory() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const token = params.get('token')

  const history = useQuery<VehicleHistoryPublicView, RepositoryError>({
    queryKey: ['shared-vehicle-history', token],
    queryFn: () => sharedVehicleHistoryApi!.read(token as string),
    enabled: Boolean(token) && sharedVehicleHistoryApi !== null,
    /* Never retried on its own: a dead link stays dead, a rate limit is made
     * worse by retrying, and a network failure gets a button the reader
     * presses when they are ready. */
    retry: false,
  })

  if (!token) {
    return (
      <Frame>
        <EmptyState
          icon="Link"
          title={t('No history link')}
          description={t('Open the link the vehicle’s owner shared with you.')}
        />
      </Frame>
    )
  }
  if (sharedVehicleHistoryApi === null) {
    return (
      <Frame>
        <EmptyState
          icon="Link"
          title={t('Shared vehicle history is not available here')}
          description={t('This copy of the app is not connected to the workshop’s server, so no history can be shown.')}
        />
      </Frame>
    )
  }
  if (history.isError) {
    return (
      <Frame>
        <LoadError error={history.error} onRetry={() => void history.refetch()} />
      </Frame>
    )
  }
  if (!history.data) {
    return (
      <Frame>
        <Loading label={t('Loading the vehicle history…')} />
      </Frame>
    )
  }
  return <HistoryView view={history.data} />
}

/** One message per thing the reader can act on. 404 covers unknown, expired
 *  and revoked alike because the server deliberately does not say which. */
function LoadError({ error, onRetry }: { error: RepositoryError; onRetry: () => void }) {
  const { t } = usePreferences()
  if (error.status === 404) {
    return (
      <EmptyState
        icon="XCircle"
        title={t('This history link is not available')}
        description={t(
          'The link may have expired, been withdrawn by the owner, or been copied incompletely. Ask the vehicle’s owner for a new link.',
        )}
      />
    )
  }
  if (error.status === 429) {
    return (
      <ErrorState
        title={t('Too many requests')}
        description={t('This link was opened too many times from your network. Wait a minute, then try again.')}
        onRetry={onRetry}
      />
    )
  }
  if (error.status === 0) {
    return (
      <ErrorState
        title={t('Could not reach the server')}
        description={t('Check your connection, then try again.')}
        onRetry={onRetry}
      />
    )
  }
  return <ErrorState title={t('Could not load the vehicle history')} onRetry={onRetry} />
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[960px] flex-col gap-4 p-4 sm:p-6">
      <Card className="p-6">{children}</Card>
    </main>
  )
}

function HistoryView({ view }: { view: VehicleHistoryPublicView }) {
  const { t, language, toggleLanguage } = usePreferences()
  const { vehicle, garage, records, prices } = view
  const title = [vehicle.make, vehicle.series, vehicle.model].filter(Boolean).join(' ')
  const garageName = garage ? (language === 'ar' ? (garage.nameAr ?? garage.nameEn) : garage.nameEn) : null

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[960px] flex-col gap-4 p-4 sm:p-6 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 font-display text-2xl font-bold text-heading">{t('Vehicle service history')}</h1>
          <p className="m-0 mt-1 text-sm text-muted">{t('A read-only record shared by the vehicle’s owner.')}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" onClick={() => window.print()}>
            <Icon name="Printer" size={16} aria-hidden />
            {t('Print')}
          </Button>
          <Button variant="outline" onClick={toggleLanguage}>
            <Icon name="Globe" size={16} aria-hidden />
            <span lang={language === 'ar' ? 'en' : 'ar'}>{language === 'ar' ? 'English' : 'العربية'}</span>
          </Button>
        </div>
      </header>

      <section aria-label={t('Vehicle')}>
        <Card className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
          <div className="min-w-0">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">{t('Vehicle')}</p>
            <p className="m-0 mt-1 text-lg font-bold text-heading">{title}</p>
            <p className="m-0 mt-1 inline-block rounded-md bg-tint-blue px-2 py-0.5 font-mono text-base font-semibold text-salis-blue" dir="ltr">
              {vehicle.plate}
            </p>
          </div>
          <dl className="m-0 grid grid-cols-2 gap-3">
            <Fact label={t('Year')} value={vehicle.year === null ? '—' : <span dir="ltr">{vehicle.year}</span>} />
            <Fact label={t('Odometer')} value={<Km value={vehicle.odometerKm} />} />
            <Fact
              label={t('Serviced by')}
              value={garageName ?? <span className="font-normal text-muted">{t('Not named by the owner')}</span>}
            />
            <Fact
              label={t('Link expires')}
              value={<span className="text-orange-ink">{formatDate(view.expiresAt, language)}</span>}
            />
          </dl>
        </Card>
      </section>

      <section aria-label={t('Service visits')} className="flex flex-col gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold text-heading">{t('Service visits')}</h2>
          <p className="m-0 mt-0.5 text-sm text-muted">{t('Completed and delivered work only, newest first.')}</p>
        </div>
        {records.length === 0 ? (
          <Card className="p-4">
            <p className="m-0 text-sm text-muted">{t('No completed service visits are recorded for this vehicle.')}</p>
          </Card>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {records.map((record) => (
              <li key={`${record.code}-${record.date}`} className="break-inside-avoid">
                <Card className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4">
                  <div className="min-w-0">
                    <p className="m-0 font-semibold text-heading">{serviceLabel(record.service, t)}</p>
                    <p className="m-0 mt-0.5 text-sm text-muted">
                      {formatDate(record.date, language)}
                      {' · '}
                      {t('Job card')} <span className="font-mono" dir="ltr">{record.code}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {record.odometerKm === null ? null : (
                      <span className="text-sm text-muted">
                        <Km value={record.odometerKm} />
                      </span>
                    )}
                    <StatusBadge value={record.status} label={t(record.status.replace(/_/g, ' '))} />
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-label={t('Invoice totals')} className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-semibold text-heading">{t('Invoice totals')}</h2>
        {prices === null ? (
          <Card className="p-4">
            <p className="m-0 text-sm text-muted">{t('The owner chose not to include prices.')}</p>
          </Card>
        ) : prices.length === 0 ? (
          <Card className="p-4">
            <p className="m-0 text-sm text-muted">{t('No invoices are recorded for this vehicle.')}</p>
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="m-0 list-none divide-y divide-border p-0">
              {prices.map((entry, index) => (
                <li key={`${entry.date}-${index}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-sm text-heading">{formatDate(entry.date, language)}</span>
                  <Money sar={entry.totalHalalas / 100} className="text-sm font-semibold text-heading" />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <p className="m-0 text-center text-xs text-muted">
        {t('Record generated')} {formatDate(view.generatedAt, language)}
      </p>
    </main>
  )
}

/** The service a visit was for, in the words the job card form offers staff
 *  when they pick it (`JobCardForm` SERVICE_OPTIONS, the contract's
 *  `jobService` enum). Literal keys, so the Arabic gate checks every one. The
 *  wire type is a plain string, so a value outside the enum still renders the
 *  way the staff timeline shows it rather than vanishing. */
function serviceLabel(service: string, t: (source: string) => string): string {
  switch (service) {
    case 'maintenance':
      return t('Maintenance')
    case 'repair':
      return t('Repair')
    case 'diagnostic':
      return t('Diagnostics')
    case 'inspection':
      return t('Inspection')
    case 'tire_service':
      return t('Tire Service')
    case 'body_paint':
      return t('Body & Paint')
    case 'ac_service':
      return t('AC Service')
    case 'oil_change':
      return t('Oil Change')
    default:
      return t(service.replace(/_/g, ' '))
  }
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-inset p-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 text-sm font-semibold text-heading">{value}</dd>
    </div>
  )
}

/** A kilometre reading: Western digits with grouping (the numerals rule in
 *  docs/I18N_RTL.md), kept LTR so the separators stay put in Arabic. */
function Km({ value }: { value: number }) {
  const { t } = usePreferences()
  return (
    <>
      <span dir="ltr">{value.toLocaleString('en-US')}</span> {t('km')}
    </>
  )
}
