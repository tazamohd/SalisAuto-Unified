import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { todayIso, type AppointmentRow, type InvoiceRow, type VehicleRow } from '../portal-data'

/* This screen was MOCK_ONLY (BLK-004): every KPI (3 vehicles, 5 messages,
 * ...) and every "recent activity" row was a hardcoded fixture.
 *
 * My Vehicles, Appointments and Open Invoices are now real, from the same
 * `vehicles`/`appointments`/`invoices` collections CustomerPortal.tsx
 * already reads. There is no cross-entity activity-feed collection in
 * Repository (app/src/data/repository.ts) or API_REGISTRY.json for the
 * "recent activity" row-level content, so that section is an honest GAP
 * state instead of invented rows. */
export function ClientPortalDashboard() {
  return (
    <CustomerOwnPortal>
      <ClientPortalDashboardRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalDashboardRecords() {
  const { t, rtl } = usePreferences()
  const { userName } = useSession()
  const isMobile = useIsMobile()

  const vehicles = useCollection('vehicles')
  const appointments = useCollection('appointments')
  const invoices = useCollection('invoices')

  const today = todayIso()
  const upcoming = ((appointments.data ?? []) as readonly AppointmentRow[]).filter(
    (row) => !row.scheduledDate || row.scheduledDate >= today
  )
  const openInvoices = ((invoices.data ?? []) as readonly InvoiceRow[]).filter(
    (row) => (row.balanceHalalas ?? 0) > 0
  )

  /* A failed read shows "—", never a 0 — "you have no open invoices" is a
   * statement a customer acts on — and the page says so with a retry
   * (BLK-013 pack U). */
  const failed = [vehicles, appointments, invoices].filter((read) => read.isError)
  const figure = (read: { isLoading: boolean; isError: boolean }, value: number) =>
    read.isLoading ? '…' : read.isError ? '—' : String(value)

  const kpis = [
    { label: t('My Vehicles'), labelEn: 'My Vehicles', value: figure(vehicles, (vehicles.data as readonly VehicleRow[] | undefined)?.length ?? 0), icon: 'Car', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)', to: '/client-portal-vehicles' },
    { label: t('Appointments'), labelEn: 'Appointments', value: figure(appointments, upcoming.length), icon: 'Calendar', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)', to: '/client-portal-appointments' },
    { label: t('Open Invoices'), labelEn: 'Open Invoices', value: figure(invoices, openInvoices.length), icon: 'FileText', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)', to: '/client-portal-invoices' },
  ]
  const greeting = `${t('Welcome back')}${rtl ? '، ' : ', '}${userName}`

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="LayoutDashboard" title={t('My Dashboard')} subtitle={greeting} />
      ) : (
        <PageHeader icon="LayoutDashboard" title={t('My Dashboard')} titleEn="My Dashboard" subtitle={greeting} />
      )}

      {failed.length > 0 ? (
        <Card className="p-4">
          <ErrorState
            title={t('Your account summary could not be loaded')}
            description={failed[0]?.error?.message}
            onRetry={() => {
              for (const read of failed) void read.refetch()
            }}
          />
        </Card>
      ) : null}

      {/* On a phone each tile is the way into its own list — a thumb-sized
       * tap target, two up, the third across the row — rather than a figure
       * the customer then has to find the menu entry for. */}
      <div className={isMobile ? 'grid grid-cols-2 gap-3 [&>*:last-child]:col-span-2' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
        {kpis.map(({ to, ...k }) => (
          <KpiCard key={k.label} {...k} to={isMobile ? to : undefined} />
        ))}
      </div>

      <Card className="p-4">
        <EmptyState
          icon="Activity"
          title={t('Recent Activity has no data source yet')}
          description={t(
            'A cross-account activity feed (service updates, invoice and message notifications) has no collection this API serves. Nothing is shown here rather than invented activity.',
          )}
        />
        <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted">
          <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
          {t('Connect the API — no data source yet:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-body">portalActivity</span>
        </p>
      </Card>
    </div>
  )
}
