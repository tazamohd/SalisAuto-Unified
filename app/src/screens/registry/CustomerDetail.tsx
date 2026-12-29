// Design: project/workshop-flow/CustomerProfile.dc.html
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { PHONE_ICON_BUTTON, PhoneBoard } from '@/components/shell/BoardPage'
import { downloadDocument, useLinkedDocuments } from '@/data/linked-documents'
import { isLive } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useDelete, useRecord, type RowOf } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useToast } from '@/components/ui/Toast'
import { invoiceMoney, toHalalas } from '@/screens/finance/money'
import { statusText } from '@/screens/workshop/CalendarGrid'
import { invoiceStanding } from '@/screens/finance/invoice-status'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { CustomerFormModal } from './CustomerForm'
import { VehicleFormModal } from './VehicleForm'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { VehicleStatusBadge } from './badges'
import { sameCustomer } from './same-record'
import { rowId } from './writes'
import { PartnerAccountingCard } from './PartnerAccountingCard'
import { usePartnerFieldAccess } from './partner-access'
import { CustomerCalls } from './CustomerCalls'
import { CustomerNotes } from './CustomerNotes'
import {
  ConsentPanel,
  PreferredContact,
  ServiceSuggestion,
  VehicleFlags,
  useCustomerProfile,
  useProfileActivity,
  whatsAppHref,
  type ProfileActivityLine,
} from './customer-profile-parts'

/** Customer profile — the staff side, drawn to
 *  `CustomerProfile{,.Mobile}.dc.html` (the canvas's name; the registry's is
 *  `CustomerDetail`, at `/customer-detail`).
 *
 *  Desktop: breadcrumb with Edit, the identity card with Call and the one
 *  orange action «بطاقة عمل · New job card», four figures, then the profile
 *  tabs beside the vehicles panel. Phone: the shell's app bar titled with the
 *  customer's name, then `PhoneBoard`'s `h1` with the call link beside it, the
 *  figures, vehicles and tabs, over a `BottomActionBar` whose primary is the
 *  new job card.
 *
 *  Where each figure comes from, all in integer halalas:
 *
 *  Visits, Avg ticket and Balance are the server's own figures over every
 *  record (`GET /customer-register/:id`); the demo build works them out from
 *  the rows it has:
 *
 *  - **Visits** — the job cards opened for this customer.
 *  - **Lifetime** — the customer row's `totalSpentHalalas`, which the server
 *    derives from paid invoices.
 *  - **Avg ticket** — the mean total of the customer's issued invoices (drafts,
 *    cancelled and rejected ones excluded), absent when there are none.
 *  - **Balance** — the sum of `balanceHalalas` over invoices still owed
 *    (unpaid, part-paid, overdue). A fixture row knows only its total, so a
 *    part-paid fixture invoice makes the balance unknowable and it shows `—`
 *    rather than overstating it.
 *
 *  The panels are searched on the server by the customer's name, at the
 *  page-size ceiling, then narrowed to the exact name or id — so they list this
 *  customer's records wherever they sit in the collection, not only page 1.
 *
 *  The Notes tab is for staff alone. The contact preference and the consent
 *  panel are the customer's own choices, so they are shown and not switched
 *  here. WhatsApp opens a chat on the staff member's own device; nothing is
 *  sent from here.
 *
 *  Kept from the screen before the port, because the boards do not draw them
 *  and they are what this screen was for: Delete, Book appointment and the
 *  customer's filed documents.
 *
 *  Contact details are redacted for technicians, QC and suppliers
 *  (`FIELD_RULES`), so the phone, email and Call are dropped rather than
 *  rendered blank. **That is presentation, not protection** — the server still
 *  sends both fields to those roles, which is recorded as a finding. */
type Customer = RowOf<'customers'>
type Vehicle = RowOf<'vehicles'>
type Job = RowOf<'jobs'>
type Invoice = RowOf<'invoices'>
type Appointment = RowOf<'appointments'>

/** Invoices that bill nobody: never issued, or voided. */
const NOT_BILLED = new Set(['draft', 'cancelled', 'rejected'])
/** Invoices with money still owed on them. */
const OWED = new Set(['unpaid', 'partial', 'overdue'])

/** Two letters for the avatar, from the customer's own name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline'
const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:text-salis-blue`
const LINK_PRIMARY = `${LINK_BUTTON} border-salis-orange bg-salis-orange text-on-orange`

function Figure({ label, value, tint, action }: { label: string; value: ReactNode; tint?: boolean; action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card tint={tint ? 'orange' : undefined} className="flex flex-col gap-0.5 px-4 py-3.5">
      <span className={cn('text-xs', tint ? 'text-orange-ink' : 'text-muted')}>{t(label)}</span>
      <span
        dir="ltr"
        className={cn(
          'text-start font-mono text-xl font-semibold rtl:text-end',
          tint ? 'text-orange-ink' : 'text-heading',
        )}
      >
        {value}
      </span>
      {action}
    </Card>
  )
}

const DOT: Record<ProfileActivityLine['dot'], string> = {
  blue: 'bg-salis-blue',
  orange: 'bg-salis-orange',
  done: 'bg-border-strong',
}

export function CustomerDetail() {
  const { t, language } = usePreferences()
  const { can, fieldHidden } = useSession()
  const partnerAccess = usePartnerFieldAccess()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [tab, setTab] = useState('activity')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [booking, setBooking] = useState(false)
  const [addingVehicle, setAddingVehicle] = useState(false)
  const [openingCard, setOpeningCard] = useState(false)

  const ref = params.get('id') ?? params.get('name') ?? ''

  /* The customer is fetched by the id the link carries (ULID), falling back
   * to a server search on the name for `?name=` links and for rows that have
   * no id (the demo fixtures). Never `.find()` over `useCollection`: that is
   * page 1 of 25, and a customer past it was "not found" after a reload
   * (DEF-002). Against the server a link that names none reads none: the first on file is
   * a record nobody chose (API-043). */
  const customers = useRecord('customers', ref, { naturalKey: (row) => row.name, orFirst: !isLive })
  const customer = customers.data as Customer | undefined
  const customerName = customer?.name ?? ''
  const id = rowId(customer)

  const byCustomer = { q: customerName, pageSize: MAX_PAGE_SIZE }
  const panelOpts = { enabled: Boolean(customerName) }
  const vehicles = useCollection('vehicles', byCustomer, panelOpts)
  const invoices = useCollection('invoices', byCustomer, panelOpts)
  const jobs = useCollection('jobs', byCustomer, panelOpts)
  const appointments = useCollection('appointments', byCustomer, panelOpts)
  const remove = useDelete('customers')
  const profile = useCustomerProfile(id)
  const facts = profile.data
  const profileActivity = useProfileActivity(facts)

  /* The papers actually filed against this customer through Document
   * Management; nothing is invented when none have been uploaded. */
  const linkedDocuments = useLinkedDocuments('customer', id, can('admin', 'v'))

  const backTo = '/customers'
  const title = t('Customer profile')

  /* Loading, error and not-found share the frame the loaded profile uses, so
   * the header and the way back are where they will be once it arrives. */
  const frame = (
    body: ReactNode,
    opts?: { heading?: string; subtitle?: ReactNode; headerAction?: ReactNode; bar?: ReactNode; crumb?: string; actions?: ReactNode },
  ) =>
    isMobile ? (
      /* `heading` is the customer's name and `title` is already translated,
       * so neither is a dictionary key. */
      <PhoneBoard
        title={opts?.heading ?? title}
        recordTitle
        subtitle={opts?.subtitle}
        titleAction={opts?.headerAction}
        actionBar={opts?.bar}
      >
        {body}
      </PhoneBoard>
    ) : (
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
            <Link to={backTo} className="text-muted no-underline hover:text-salis-blue">
              {t('Customers')}
            </Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="truncate font-semibold text-heading">
              {opts?.crumb ?? title}
            </span>
          </nav>
          {opts?.actions}
        </div>
        {body}
      </div>
    )

  if (customers.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)

  if (customers.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={customers.error?.message} onRetry={() => void customers.refetch()} />
      </Card>,
    )
  }

  if (!customer) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Search"
          title={ref ? 'Customer not found' : 'No customer chosen'}
          description={
            ref ? 'It may have been deleted, or the link is out of date.' : 'Open one from the list of customers.'
          }
          action={
            <Link to={backTo} className="text-sm font-semibold text-salis-blue no-underline">
              {t('Customers')}
            </Link>
          }
        />
      </Card>,
    )
  }

  /* The search is on the name, and two customers can share one. */
  const mine = (customerId: string | null | undefined, name: string) =>
    sameCustomer({ customerId, name }, { customerId: id, name: customerName })
  const owned = (vehicles.data ?? []).filter((v: Vehicle) => mine(v.customerId, v.owner))
  const billed = (invoices.data ?? []).filter((row: Invoice) => mine(row.customerId, row.cust))
  const worked = (jobs.data ?? []).filter((row: Job) => mine(row.customerId, row.cust))
  const booked = (appointments.data ?? [])
    .filter((row: Appointment) => mine(row.customerId, row.cust))
    .sort((a, b) => (b.scheduledDate ?? '').localeCompare(a.scheduledDate ?? ''))

  const hideContact = fieldHidden('Customer contact details')
  const canEdit = can('customers', 'e')
  const canDelete = can('customers', 'd')
  const canBook = can('appointments', 'c')
  const canJobCard = can('jobcards', 'c')
  const canAddVehicle = can('vehicles', 'c')
  const typeLabel = t(customer.type === 'fleet' ? 'Fleet Account' : 'Individual')
  const since = customer._createdAt ? formatDate(customer._createdAt, language, { month: 'short', year: 'numeric' }) : null
  const date = (value?: string) => (value ? formatDate(value, language) : null)

  // ── The four figures ──────────────────────────────────────────────────────
  const lifetime = customer.totalSpentHalalas ?? toHalalas(customer.spent ?? '')
  const issued = billed.filter((row) => !NOT_BILLED.has(row.status))
  const issuedTotal = issued.reduce((sum, row) => sum + invoiceMoney(row).totalHalalas, 0)
  const avgTicket = issued.length > 0 ? Math.round(issuedTotal / issued.length) : null
  const owed = billed.filter((row) => OWED.has(row.status))
  const balanceKnown = owed.every((row) => invoiceMoney(row).fromServer || row.status !== 'partial')
  const balance = balanceKnown ? owed.reduce((sum, row) => sum + invoiceMoney(row).balanceHalalas, 0) : null
  /* With a server, its own count over every record; the panels' rows only in
   * the demo build, which has nothing else. */
  const served = isLive && !profile.isPending
  const waiting = profile.isLoading || (!served && invoices.isLoading)
  const figureValue = (value: number | null) => (waiting ? '…' : value == null ? '—' : <Money halalas={value} bare />)
  const visits = profile.isLoading || (!facts && jobs.isLoading) ? '…' : facts ? (facts.visits ?? '—') : worked.filter((row) => row.st !== 'cancelled').length
  const owes = facts ? facts.balanceHalalas : balance

  const figures = (
    <section aria-label={t('Summary')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Visits" value={visits} />
      <Figure label="Lifetime" value={lifetime == null ? '—' : <Money halalas={lifetime} bare />} />
      <Figure label="Avg ticket" value={figureValue(facts ? facts.averageInvoiceHalalas : avgTicket)} />
      <Figure
        label="Balance due"
        value={figureValue(owes)}
        tint={Boolean(owes && owes > 0)}
        action={
          owes && owes > 0 ? (
            <button
              type="button"
              onClick={() => setTab('invoices')}
              className="inline-flex min-h-11 cursor-pointer items-center self-start border-none bg-transparent p-0 text-[13px] font-semibold text-orange-ink underline"
            >
              {t('Show invoices')}
            </button>
          ) : null
        }
      />
    </section>
  )

  // ── The vehicles panel ────────────────────────────────────────────────────
  const vehiclePanel = (
    <Card className="flex flex-col gap-1 px-5 py-2">
      <h2 className="m-0 mt-2 flex flex-wrap items-baseline gap-2 text-[15px] font-bold text-heading">
        {t('Vehicles')}
        <span dir="ltr" className="text-xs font-normal text-muted">
          {owned.length}
        </span>
      </h2>
      {vehicles.isLoading ? (
        <Loading label={t('Loading...')} />
      ) : owned.length === 0 ? (
        <EmptyState icon="Car" title="No vehicles yet" description="Vehicles are added at check-in." />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {owned.map((vehicle) => (
            <li key={vehicle.plate} className="border-t border-border">
              <Link
                to={`/vehicle-detail?plate=${encodeURIComponent(vehicle.plate)}`}
                className="flex min-h-16 items-center gap-3 py-2.5 text-body no-underline hover:text-salis-blue"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span dir="ltr" className="truncate text-start text-sm font-semibold text-heading rtl:text-end">
                    {vehicle.make}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <PlateTag plate={vehicle.plate} />
                    <span dir="ltr" className="font-mono">
                      {vehicle.mileage}
                    </span>
                  </span>
                  <VehicleFlags profile={facts} vehicleId={rowId(vehicle)} />
                </span>
                <VehicleStatusBadge value={vehicle.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canAddVehicle ? (
        <button
          type="button"
          onClick={() => setAddingVehicle(true)}
          className="inline-flex min-h-11 cursor-pointer items-center self-start border-none bg-transparent p-0 text-[13px] font-semibold text-link hover:text-salis-blue"
        >
          {`+ ${t('Add vehicle')}`}
        </button>
      ) : null}
    </Card>
  )

  // ── The profile tabs ──────────────────────────────────────────────────────
  const activity: ProfileActivityLine[] = [
    ...worked.map(
      (job): ProfileActivityLine => ({
        key: `job-${job.id}`,
        at: job._createdAt,
        title: `${t(job.svc.replace(/_/g, ' '))} · ${job.veh}`,
        detail: (
          <>
            <MonoId id={job.id} /> · {t(job.st.replace(/_/g, ' '))}
          </>
        ),
        dot: job.st === 'completed' || job.st === 'delivered' ? 'done' : 'blue',
        to: `/job-card-detail?id=${encodeURIComponent(job.id)}`,
      }),
    ),
    ...billed
      .filter((row) => row.status !== 'draft')
      .map(
        (invoice): ProfileActivityLine => ({
          key: `inv-${invoice.id}`,
          at: invoice._createdAt,
          title: (
            <>
              {t('Invoice')} <MonoId id={invoice.id} />
            </>
          ),
          detail: (
            <>
              {t(invoiceStanding(invoice).label)} · <Money halalas={invoiceMoney(invoice).totalHalalas} />
            </>
          ),
          dot: OWED.has(invoice.status) ? 'orange' : 'done',
          to: `/invoice-detail?id=${encodeURIComponent(invoice.id)}`,
        }),
      ),
    ...profileActivity,
  ].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))

  const activityPanel =
    jobs.isLoading || invoices.isLoading ? (
      <Loading label={t('Loading...')} />
    ) : activity.length === 0 ? (
      <EmptyState icon="History" title="No activity yet" description="Job cards and invoices for this customer appear here." />
    ) : (
      <ol className="m-0 flex list-none flex-col p-0 py-1">
        {activity.map((line) => (
          <li key={line.key} className="flex gap-3 border-b border-border py-3 last:border-b-0">
            <span aria-hidden className={cn('mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full', DOT[line.dot])} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex justify-between gap-2">
                <span className="text-sm font-semibold text-heading">{line.title}</span>
                {line.at ? <span className="whitespace-nowrap text-xs text-muted">{date(line.at)}</span> : null}
              </span>
              <span className="text-[13px] text-muted">{line.detail}</span>
              {line.to ? (
                <Link to={line.to} className="self-start py-1.5 text-[13px] font-semibold text-link no-underline hover:text-salis-blue">
                  {t('View')}
                </Link>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    )

  const invoicePanel = invoices.isLoading ? (
    <Loading label={t('Loading...')} />
  ) : billed.length === 0 ? (
    <EmptyState icon="Receipt" title="No invoices yet" description="Invoices are raised when a job is delivered." />
  ) : (
    <ul className="m-0 flex list-none flex-col p-0">
      {billed.map((invoice) => (
        <li key={invoice.id} className="border-b border-border last:border-b-0">
          <Link
            to={`/invoice-detail?id=${encodeURIComponent(invoice.id)}`}
            className="flex min-h-14 items-center gap-3 text-body no-underline hover:text-salis-blue"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <MonoId id={invoice.id} />
              <span className="text-xs text-muted">{t(invoice.due)}</span>
            </span>
            <Money halalas={invoiceMoney(invoice).totalHalalas} className="font-semibold text-heading" />
            <StatusChip tone={toneOf(invoiceStanding(invoice).status)}>
              {t(invoiceStanding(invoice).label)}
            </StatusChip>
          </Link>
        </li>
      ))}
    </ul>
  )

  const bookButton = canBook ? (
    <Button variant="secondary" className="self-start" onClick={() => setBooking(true)}>
      <Icon name="CalendarPlus" size={16} />
      {t('Book Appointment')}
    </Button>
  ) : null

  const bookingPanel = appointments.isLoading ? (
    <Loading label={t('Loading...')} />
  ) : (
    <div className="flex flex-col gap-2 py-3">
      {booked.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No bookings for this customer.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {booked.map((row, i) => (
            <li
              key={row._id ?? `${row.time}-${row.plate}-${i}`}
              className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold text-heading">{`${t(row.svc)} · ${row.veh}`}</span>
                <span className="text-xs text-muted">
                  {row.scheduledDate ? `${date(row.scheduledDate)} · ` : ''}
                  <span dir="ltr">{row.time}</span>
                </span>
              </span>
              {statusText(row.status) ? (
                <StatusChip tone={toneOf(row.status)}>{t(statusText(row.status) as string)}</StatusChip>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {bookButton}
    </div>
  )

  const tabs = (
    <Card className="flex min-w-0 flex-col px-6 pb-3 pt-1">
      <Tabs value={tab} onChange={setTab}>
        <TabList label="Profile sections">
          <Tab id="activity">{t('Activity')}</Tab>
          <Tab id="invoices">{t('Invoices')}</Tab>
          <Tab id="bookings">{t('Bookings')}</Tab>
          {id && isLive ? <Tab id="notes">{t('Notes')}</Tab> : null}
          {id && can('callcenter', 'v') ? <Tab id="calls">{t('Calls')}</Tab> : null}
          {partnerAccess.seesCard ? <Tab id="accounting">{t('Accounting')}</Tab> : null}
        </TabList>
        <TabPanel id="activity">{activityPanel}</TabPanel>
        <TabPanel id="invoices">{invoicePanel}</TabPanel>
        <TabPanel id="bookings">{bookingPanel}</TabPanel>
        {id && isLive ? (
          <TabPanel id="notes">
            <CustomerNotes customerId={id} />
          </TabPanel>
        ) : null}
        {id && can('callcenter', 'v') ? (
          <TabPanel id="calls">
            <CustomerCalls customerId={id} />
          </TabPanel>
        ) : null}
        {/* Finance F1-05: the customer's partner — identification, National
         *  Address, receivable, payment term and credit limit. Absent for a
         *  role given none of its guarded fields (`PARTNER_FIELD_ACCESS`). */}
        {partnerAccess.seesCard ? (
          <TabPanel id="accounting">
            <PartnerAccountingCard partnerId={customer.partnerId} side="customer" />
          </TabPanel>
        ) : null}
      </Tabs>
    </Card>
  )

  const readOnly = canEdit ? null : (
    <ReadOnlyNotice message={t('Read-only — your role can view this customer but not change it.')} />
  )

  /* Call dials the record's own number on the device; a redacted or missing
   * number means no Call at all rather than a dead control. */
  const dialHref = !hideContact && customer.phone ? `tel:${customer.phone.replace(/\s+/g, '')}` : null

  const chatHref = hideContact ? null : whatsAppHref(customer.phone)

  /* One car is the car; of several, the form asks which. */
  const onlyVehicle = owned.length === 1 ? owned[0] : undefined

  const suggestion = <ServiceSuggestion profile={facts} vehicles={owned} onSent={() => void profile.refetch()} />

  const documents =
    linkedDocuments.files.length > 0 ? (
      <Attachments files={linkedDocuments.files} title={t('Documents')} onDownload={(file) => onDownloadDocument(file)} />
    ) : null

  const tierChip = facts?.loyaltyTier ? (
    /* The workshop's own name for the tier, so it is not translated. */
    <StatusChip tone="done">
      <bdi>{facts.loyaltyTier}</bdi>
    </StatusChip>
  ) : null

  const manageButtons = (
    <>
      {canEdit ? (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Icon name="Pencil" size={14} />
          {t('Edit')}
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="secondary" onClick={() => setDeleting(true)}>
          <Icon name="Trash2" size={14} />
          {t('Delete')}
        </Button>
      ) : null}
    </>
  )

  const modals = (
    <>
      {booking ? (
        <AppointmentForm open onClose={() => setBooking(false)} prefill={{ customerName: customer.name, customerId: id, plate: onlyVehicle?.plate }} />
      ) : null}
      {editing ? <CustomerFormModal open onClose={() => setEditing(false)} customer={customer} /> : null}
      {addingVehicle ? (
        <VehicleFormModal
          open
          owner={{ id, name: customer.name }}
          onClose={() => {
            setAddingVehicle(false)
            if (isLive) void profile.refetch()
          }}
        />
      ) : null}
      {openingCard ? (
        <JobCardForm
          open
          onClose={() => setOpeningCard(false)}
          prefill={{ customerName: customer.name, customerId: id, vehicleId: rowId(onlyVehicle) }}
        />
      ) : null}
      {deleting ? (
        <DeleteRecordModal
          open
          onClose={() => setDeleting(false)}
          kind="Customer"
          name={customer.name}
          consequences={
            <>
              <Consequence count={owned.length} label="vehicles stay in the registry" />
              <Consequence label="Job cards and invoices keep their history" />
            </>
          }
          onConfirm={async () => {
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id })
            toast.show({ title: t('Customer deleted'), description: customer.name })
            // Staying on the profile of a record that no longer exists would
            // show a not-found panel a second later; go back to the list.
            navigate(backTo)
          }}
        />
      ) : null}
    </>
  )

  function onDownloadDocument(file: AttachmentFile) {
    const row = linkedDocuments.rowById(file.id)
    if (!row) return
    void downloadDocument(row).catch((cause: unknown) => {
      toast.show({
        title: t('Download failed'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
    })
  }

  if (isMobile) {
    return (
      <>
        {frame(
          <>
            {readOnly}
            {tierChip ? <div className="flex">{tierChip}</div> : null}
            <PreferredContact profile={facts} />
            {figures}
            {suggestion}
            {vehiclePanel}
            {tabs}
            <ConsentPanel profile={facts} />
            {documents}
            {canEdit || canDelete ? <div className="flex flex-wrap gap-2">{manageButtons}</div> : null}
          </>,
          {
            heading: customer.name,
            subtitle: (
              <>
                {typeLabel}
                {hideContact ? null : (
                  <>
                    {' · '}
                    <span dir="ltr">{customer.phone}</span>
                  </>
                )}
              </>
            ),
            headerAction: dialHref ? (
              <span className="flex gap-2">
                <a href={dialHref} aria-label={t('Call')} className={PHONE_ICON_BUTTON}>
                  <Icon name="Phone" size={18} />
                </a>
                {chatHref ? (
                  <a href={chatHref} target="_blank" rel="noreferrer" aria-label={t('WhatsApp')} className={PHONE_ICON_BUTTON}>
                    <Icon name="MessageCircle" size={18} />
                  </a>
                ) : null}
              </span>
            ) : null,
            bar: canJobCard ? (
              <button type="button" onClick={() => setOpeningCard(true)} className={`${LINK_PRIMARY} min-h-[52px] w-full cursor-pointer`}>
                {`+ ${t('New job card')}`}
              </button>
            ) : undefined,
          },
        )}
        {modals}
      </>
    )
  }

  return (
    <>
      {frame(
        <>
          {readOnly}
          <Card className="flex flex-wrap items-center gap-4 px-6 py-5">
            <span
              aria-hidden
              className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-chip text-[22px] font-bold text-heading"
            >
              {initialsOf(customer.name)}
            </span>
            <span className="flex min-w-[260px] flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading">{customer.name}</h1>
                <StatusChip tone={customer.type === 'fleet' ? 'progress' : 'neutral'}>{typeLabel}</StatusChip>
                {tierChip}
              </span>
              <span className="flex flex-wrap items-center gap-x-1 text-sm text-muted">
                {hideContact ? null : (
                  <>
                    <span dir="ltr" className="font-mono">
                      {customer.phone}
                    </span>
                    {customer.email ? <span>{` · ${customer.email}`}</span> : null}
                  </>
                )}
                {since ? <span>{`${hideContact ? '' : ' · '}${t('Customer since')} ${since}`}</span> : null}
              </span>
              <PreferredContact profile={facts} />
            </span>
            <span className="flex flex-wrap gap-2">
              {dialHref ? (
                <a href={dialHref} className={LINK_SECONDARY}>
                  <Icon name="Phone" size={18} />
                  {t('Call')}
                </a>
              ) : null}
              {chatHref ? (
                <a href={chatHref} target="_blank" rel="noreferrer" className={LINK_SECONDARY}>
                  <Icon name="MessageCircle" size={18} />
                  {t('WhatsApp')}
                </a>
              ) : null}
              {canBook ? (
                <Button variant="secondary" onClick={() => setBooking(true)}>
                  <Icon name="CalendarPlus" size={16} />
                  {t('Book Appointment')}
                </Button>
              ) : null}
              {canJobCard ? (
                <button type="button" onClick={() => setOpeningCard(true)} className={`${LINK_PRIMARY} cursor-pointer`}>
                  {`+ ${t('New job card')}`}
                </button>
              ) : null}
            </span>
          </Card>
          {figures}
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{tabs}</div>
            <div className="flex flex-[1_1_320px] flex-col gap-4">
              {vehiclePanel}
              {suggestion}
              <ConsentPanel profile={facts} />
              {documents}
            </div>
          </div>
        </>,
        { crumb: customer.name, actions: canEdit || canDelete ? <span className="flex gap-2">{manageButtons}</span> : undefined },
      )}
      {modals}
    </>
  )
}
