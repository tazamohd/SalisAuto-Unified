import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  AppListRow,
  AppActionBar,
  AppSection,
} from '@/components/shell/CustomerAppShell'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
  MobilePageHeader,
} from '@/components/shell/MobileShell'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { EmptyState } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { localIsoDate } from '@/screens/call-center/call-log'
import { useIsMobile } from '@/lib/useMediaQuery'
import { TERMINAL_APPOINTMENT } from './bookings'
import { CustomerAppAccount, ProfileErasure } from './CustomerAppProfile'
import { DeleteAccountSection } from '@/components/account/DeleteAccount'

/** The eleven customer-app screens. They render inside `CustomerAppShell`,
 *  which supplies the 430px frame, header and bottom tab bar. */

// ── Home ────────────────────────────────────────────────────────────────────
/* The home screen lives in its own file and is re-exported for the route
 * table's lazy import, like the garage below. */
export { CustomerAppHome } from './CustomerAppHome'

// ── Garage ──────────────────────────────────────────────────────────────────
/* The garage graduated into its own file — the one customer screen the frame
 * does not draw. It is re-exported here so the route table's lazy import
 * (`lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppGarage')`)
 * still finds the named export it asks for. */
export { CustomerAppGarage } from './CustomerAppGarage'

// ── Appointments ────────────────────────────────────────────────────────────
/** The customer's own bookings — all of them, and the ones still to come
 *  first.
 *
 *  The list was the API's default page of 25 rows trimmed to four cards, so a
 *  customer with more than four bookings saw four of them and had no way to
 *  reach the rest: the history behind the next visit was invisible. The whole
 *  collection is read now, split into the visits still to come and the ones
 *  behind them, and each booking opens its own record — the date, the bay,
 *  the technician — instead of one line of it.
 *
 *  Row scope is the server's, as everywhere in the customer app: the rows a
 *  customer session gets back are already theirs.
 */
export function CustomerAppAppointments() {
  return (
    <CustomerOwnPortal>
      <CustomerAppAppointmentsRecords />
    </CustomerOwnPortal>
  )
}

function CustomerAppAppointmentsRecords() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { data: appointments = [], isLoading, isError, error, refetch } = useWholeCollection('appointments')
  const isMobile = useIsMobile()
  const [detail, setDetail] = useState<RowOf<'appointments'> | null>(null)

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  /* A booking with no date cannot be placed in time, so it follows every
   * dated one — the same rule the home card's "next" uses. */
  const today = localIsoDate()
  const dateOf = (a: RowOf<'appointments'>) => a.scheduledDate ?? ''
  const upcoming = appointments
    .filter((a) => !TERMINAL_APPOINTMENT.has(a.status) && (a.scheduledDate == null || a.scheduledDate >= today))
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
  const past = appointments
    .filter((a) => TERMINAL_APPOINTMENT.has(a.status) || (a.scheduledDate != null && a.scheduledDate < today))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))

  /* The phone composition: the page's own title, then one card per booking
   * with its time, vehicle and plate as labelled lines. The booking action
   * stays the frame's own sticky bar, because a phone's bottom edge belongs
   * to the primary action and the tab bar already owns the space below it. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <MobilePageHeader icon="Calendar" title="My Bookings" />
        {appointments.length === 0 ? (
          <EmptyState
            icon="Calendar"
            title={t('No upcoming appointment')}
            description={t('Book a service and it appears here.')}
          />
        ) : (
          <>
            {upcoming.length > 0 ? (
              <section aria-label={t('Upcoming')} className="flex flex-col gap-2">
                <h2 className="m-0 text-xs font-semibold text-muted">{t('Upcoming')}</h2>
                <MobileList>
                  {upcoming.map((appointment, index) => (
                    <BookingCard
                      key={`${appointment.plate}-${index}`}
                      booking={appointment}
                      onOpen={() => setDetail(appointment)}
                    />
                  ))}
                </MobileList>
              </section>
            ) : null}
            {past.length > 0 ? (
              <section aria-label={t('Past')} className="flex flex-col gap-2">
                <h2 className="m-0 text-xs font-semibold text-muted">{t('Past')}</h2>
                <MobileList>
                  {past.map((appointment, index) => (
                    <BookingCard
                      key={`${appointment.plate}-${index}`}
                      booking={appointment}
                      onOpen={() => setDetail(appointment)}
                    />
                  ))}
                </MobileList>
              </section>
            ) : null}
          </>
        )}
        <AppActionBar>
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            onClick={() => navigate('/customer-portal/booking')}
          >
            <Icon name="CalendarPlus" size={18} />
            {t('Book Service')}
          </Button>
        </AppActionBar>
        {detail ? <BookingDetails booking={detail} onClose={() => setDetail(null)} /> : null}
      </div>
    )
  }

  return (
    <>
      <AppSection title={t('My Bookings')} />
      {appointments.length === 0 ? (
        <EmptyState
          icon="Calendar"
          title={t('No upcoming appointment')}
          description={t('Book a service and it appears here.')}
        />
      ) : null}
      {upcoming.length > 0 ? (
        <section aria-label={t('Upcoming')} className="flex flex-col gap-2">
          <h2 className="m-0 text-xs font-semibold text-muted">{t('Upcoming')}</h2>
          {upcoming.map((appointment, index) => (
            <AppListRow
              key={`${appointment.plate}-${index}`}
              icon="Calendar"
              title={t(appointment.svc)}
              subtitle={`${t(appointment.time)} · ${appointment.veh}`}
              trailing={
                <StatusChip tone={toneOf(appointment.status)}>
                  {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
                </StatusChip>
              }
              onClick={() => setDetail(appointment)}
            />
          ))}
        </section>
      ) : null}
      {past.length > 0 ? (
        <section aria-label={t('Past')} className="flex flex-col gap-2">
          <h2 className="m-0 text-xs font-semibold text-muted">{t('Past')}</h2>
          {past.map((appointment, index) => (
            <AppListRow
              key={`${appointment.plate}-${index}`}
              icon="Calendar"
              title={t(appointment.svc)}
              subtitle={`${t(appointment.time)} · ${appointment.veh}`}
              trailing={
                <StatusChip tone={toneOf(appointment.status)}>
                  {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
                </StatusChip>
              }
              onClick={() => setDetail(appointment)}
            />
          ))}
        </section>
      ) : null}
      {/* Goes to the form that actually books: `portals/CustomerPortalBooking.tsx`
        * is the one screen that writes an appointment (real `vehicles` and
        * `services`, taken slots derived from real `appointments`, a real
        * `POST /appointments`), so this points there rather than growing a
        * second appointment-writer with its own idea of which bays are free. */}
      <AppActionBar>
        <Button variant="primary" size="lg" className="flex-1" onClick={() => navigate('/customer-portal/booking')}>
          <Icon name="CalendarPlus" size={18} />
          {t('Book Service')}
        </Button>
      </AppActionBar>
      {detail ? <BookingDetails booking={detail} onClose={() => setDetail(null)} /> : null}
    </>
  )
}

/** One booking, as a card of labelled lines. The card is the control: it
 *  opens the booking's own record. */
function BookingCard({ booking, onOpen }: { booking: RowOf<'appointments'>; onOpen: () => void }) {
  const { t } = usePreferences()
  return (
    <MobileCard>
      <button type="button" onClick={onOpen} className="flex w-full flex-col gap-2 text-start">
        <MobileCardHeader
          title={booking.svc}
          trailing={
            <StatusChip tone={toneOf(booking.status)}>
              {t(booking.status[0].toUpperCase() + booking.status.slice(1))}
            </StatusChip>
          }
        />
        <MobileCardRow label="Time" value={booking.time} />
        <MobileCardRow label="Vehicle" value={booking.veh} />
        <MobileCardRow label="Plate" value={<span dir="ltr">{booking.plate}</span>} />
      </button>
    </MobileCard>
  )
}

/** The booking's own record, opened from the list. Every line is a field the
 *  row carries — nothing the screen made up, and no number it invented. */
function BookingDetails({ booking, onClose }: { booking: RowOf<'appointments'>; onClose: () => void }) {
  const { t } = usePreferences()
  const fields: Array<{ label: string; value: ReactNode }> = [
    { label: t('Date'), value: booking.scheduledDate || '—' },
    { label: t('Time'), value: booking.time },
    { label: t('Service'), value: booking.svc },
    { label: t('Vehicle'), value: booking.veh },
    { label: t('Plate'), value: <span dir="ltr">{booking.plate}</span> },
    { label: t('Technician'), value: booking.tech || '—' },
    { label: t('Bay'), value: booking.bay || '—' },
    { label: t('Duration'), value: booking.mins ? `${booking.mins} ${t('min')}` : '—' },
  ]
  return (
    <Modal
      open
      onClose={onClose}
      icon="Calendar"
      title="Booking details"
      subject={booking.plate}
      footer={
        <Button onClick={onClose}>{t('Close')}</Button>
      }
    >
      <dl className="m-0 grid grid-cols-2 gap-3">
        {fields.map((field) => (
          <div key={field.label}>
            <dt className="text-[11px] text-muted">{field.label}</dt>
            <dd className="m-0 text-sm font-semibold text-heading">{field.value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}

// ── Service tracking ────────────────────────────────────────────────────────
export { CustomerAppServiceTracking } from './CustomerAppServiceTracking'

// ── Wallet · Orders · Marketplace · Notifications · Insurance ────────────────
// Graduated to their own files in BLK-013 (pack AH1) and the NS7 portal slice,
// each on a real source: `CustomerAppWallet.tsx`, `CustomerAppOrders.tsx`,
// `CustomerAppMarketplace.tsx`, `CustomerAppNotifications.tsx` and
// `CustomerAppInsurance.tsx`.

// ── Profile ─────────────────────────────────────────────────────────────────
/** `CustomerApp.Profile.dc.html` — "My account". The account section (read and
 *  edit) and the erasure request live in `./CustomerAppProfile` — the file
 *  crossed its 1000-line ceiling with them in it, and their header carries the
 *  full account-and-erasure story. What stays here is the frame the board
 *  draws: the avatar row, the menu rows (every destination a real screen) and
 *  the logout. The two panels mount by name, so the registry credits this
 *  screen with exactly the reads they make. */
export function CustomerAppProfile() {
  const { t } = usePreferences()
  const { userName, roleLabel, signOut } = useSession()
  const navigate = useNavigate()

  return (
    <>
      <div className="flex flex-col items-center gap-2 py-3">
        <Avatar name={userName} size={64} />
        <p className="text-sm font-bold text-heading">{userName}</p>
        <p className="text-xs text-muted">{roleLabel}</p>
      </div>

      <CustomerAppAccount />

      <AppListRow icon="Wallet" title={t('Wallet')} onClick={() => navigate('/customer-app/wallet')} />
      <AppListRow icon="Package" title={t('My Orders')} onClick={() => navigate('/customer-app/orders')} />
      <AppListRow icon="Bell" title={t('Notifications')} onClick={() => navigate('/customer-app/notifications')} />
      <AppListRow icon="Shield" title={t('Insurance')} onClick={() => navigate('/customer-app/insurance')} />
      <AppListRow icon="Banknote" title={t('Loans')} onClick={() => navigate('/customer-app/loans')} />
      <AppListRow
        icon="LogOut"
        tone="orange"
        title={t('Logout')}
        onClick={() => {
          signOut()
          navigate('/login', { replace: true })
        }}
      />

      <ProfileErasure />
      <DeleteAccountSection compact customer />
    </>
  )
}
