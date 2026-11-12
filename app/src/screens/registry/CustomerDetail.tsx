import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { DetailPage, type DetailRecord, type DetailStat } from '@/components/shell/DetailPage'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money, parseSar } from '@/components/ui/Money'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Bilingual } from '@/components/ui/Bilingual'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { CHECK_IN_ROUTE } from '@/data/design-nav'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { ActivityFeed, type ActivityItem } from '@/components/ui/ActivityFeed'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { downloadDocument, useLinkedDocuments } from '@/data/linked-documents'
import { Comments, type Comment } from '@/components/ui/Comments'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MAX_PAGE_SIZE, useCollection, useDelete, useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useToast } from '@/components/ui/Toast'
import { CustomerFormModal } from './CustomerForm'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { InvoiceStatusBadge, VehicleStatusBadge } from './badges'
import { derived, rowId } from './writes'
import { PartnerAccountingCard } from './PartnerAccountingCard'

/** Customer 360 — `CustomerDetail.dc.html` and `.Mobile.dc.html`.
 *
 *  Desktop: the profile header, a four-stat strip, the vehicles and invoices
 *  panels side by side, and the service-history table. Phone: the compact
 *  profile card, three different stats, and the vehicles panel alone — which is
 *  what the mobile design draws, not a narrowed copy of the desktop one. Both
 *  come out of one `DetailPage`, with `on: 'desktop' | 'mobile'` marking the
 *  parts that genuinely differ.
 *
 *  Two deliberate departures from the prototype, both because the alternative
 *  would be inventing data:
 *
 *  - The service-history table drops the design's Date, Technician and Cost
 *    columns. A job card carries customer, vehicle, service, status and
 *    priority; it carries no date, no assigned-technician name and no total, so
 *    those three columns could only have been filled with numbers nobody wrote.
 *    The columns that exist are shown.
 *  - "Member Since" appears only when the record actually carries a creation
 *    timestamp, which the API sends and the demo fixtures do not.
 *
 *  Contact details are redacted for technicians, QC and suppliers
 *  (`FIELD_RULES`), so the email and phone are dropped from the header rather
 *  than rendered blank. **That is presentation, not protection** — the server
 *  still sends both fields to those roles today, which is recorded as a finding
 *  rather than papered over here. */
/** `email`/`type` and entity metadata are typed on `Repository` itself now
 *  (F-020), so `RowOf<'customers'>` already carries them. */
type Customer = RowOf<'customers'>
type Vehicle = RowOf<'vehicles'>
type Job = RowOf<'jobs'>

export function CustomerDetail() {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [booking, setBooking] = useState(false)

  const ref = params.get('id') ?? params.get('name') ?? ''

  /* The customer is fetched by the id the link carries (ULID), falling back
   * to a server search on the name for `?name=` links and for rows that have
   * no id (the demo fixtures). Never `.find()` over `useCollection`: that is
   * page 1 of 25, and a customer past it was "not found" after a reload
   * (DEF-002). With no ref at all, the design's own screens show the first
   * record, and `useRecord` keeps that. */
  const customers = useRecord('customers', ref, { naturalKey: (row) => row.name })
  const customer = customers.data as Customer | undefined
  const customerName = customer?.name ?? ''

  /* The panels are searched on the server by the customer's name (vehicles
   * search `ownerName`, invoices and jobs `customerName`), at the page-size
   * ceiling, then narrowed to the exact name below — so they list this
   * customer's records wherever those sit in the collection, not only the
   * ones that happen to be on page 1. */
  const byCustomer = { q: customerName, pageSize: MAX_PAGE_SIZE }
  const panelOpts = { enabled: Boolean(customerName) }
  const vehicles = useCollection('vehicles', byCustomer, panelOpts)
  const invoices = useCollection('invoices', byCustomer, panelOpts)
  const jobs = useCollection('jobs', byCustomer, panelOpts)
  const remove = useDelete('customers')
  const owned = (vehicles.data ?? []).filter((v: Vehicle) => customerName && v.owner === customerName)
  const billed = (invoices.data ?? []).filter((row) => customerName && row.cust === customerName)
  const worked = (jobs.data ?? []).filter((row: Job) => customerName && row.cust === customerName)

  const activities: ActivityItem[] = useMemo(
    () =>
      customerName
        ? worked.slice(0, 5).map((job, i) => ({
            id: `act-${job.id}`,
            icon: i % 2 === 0 ? 'Wrench' : 'CheckCircle',
            user: customerName,
            action: job.st === 'completed' ? 'completed' : 'started',
            target: job.id,
            time: t(job.st.replace(/_/g, ' ')),
          }))
        : [],
    [worked, customerName, t]
  )

  const comments: Comment[] = useMemo(
    () =>
      customerName
        ? worked.slice(0, 3).map((job) => ({
            id: `cmt-${job.id}`,
            author: customerName,
            text: `${t(job.svc.replace(/_/g, ' '))} — ${t(job.st.replace(/_/g, ' '))}`,
            time: t(job.pr),
          }))
        : [],
    [worked, customerName, t]
  )

  /* The papers actually filed against this customer through Document
   * Management; nothing is invented when none have been uploaded. */
  const linkedDocuments = useLinkedDocuments('customer', rowId(customer), can('admin', 'v'))

  const onDownloadDocument = (file: AttachmentFile) => {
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

  if (customers.isLoading) return <DetailPage title={t('Customers')} loading />

  if (customers.isError) {
    return (
      <DetailPage
        title={t('Customers')}
        back={{ to: '/customers', label: 'Customers' }}
        error={{ message: customers.error?.message, onRetry: () => void customers.refetch() }}
      />
    )
  }

  if (!customer) {
    return (
      <DetailPage
        title={t('Customers')}
        back={{ to: '/customers', label: 'Customers' }}
        notFound={{
          title: 'Customer not found',
          description: 'It may have been deleted, or the link is out of date.',
        }}
      />
    )
  }

  const hideContact = fieldHidden('Customer contact details')
  const id = rowId(customer)
  const memberSince = customer._createdAt ? customer._createdAt.slice(0, 4) : undefined

  const canBook = can('appointments', 'c')
  const canJobCard = can('jobcards', 'c')
  /* The profile's one orange action is «بطاقة عمل · New job card»: a job card
   * starts at check-in. Booking is the secondary route to the same visit. */
  const jobCardButton = (
    <Button onClick={() => navigate(CHECK_IN_ROUTE)}>
      <Icon name="Plus" size={16} />
      <Bilingual inline en="New job card" ar="بطاقة عمل" subClassName="text-current opacity-80" />
    </Button>
  )
  const bookButton = (
    <Button variant="secondary" onClick={() => setBooking(true)}>
      <Icon name="CalendarPlus" size={16} />
      <Bilingual inline en="Book Appointment" />
    </Button>
  )

  const summary: DetailStat[] = [
    { label: 'Total Jobs', value: worked.length, icon: 'Wrench', on: 'desktop' },
    {
      label: 'Total Spent',
      value: <Money sar={parseSar(customer.spent ?? '')} />,
      icon: 'DollarSign',
      on: 'desktop',
    },
    { label: 'Vehicles', value: derived(customer.vehicles), icon: 'Car', on: 'desktop' },
    ...(memberSince
      ? [
          {
            label: 'Member Since',
            value: (
              <span dir="ltr" className="font-mono">
                {memberSince}
              </span>
            ),
            icon: 'Calendar',
            on: 'desktop' as const,
          },
        ]
      : []),
    // The phone screen shows a different three.
    { label: 'Vehicles Count', value: derived(customer.vehicles), on: 'mobile' },
    { label: 'Total Spent', value: <Money sar={parseSar(customer.spent ?? '')} />, on: 'mobile' },
    { label: 'Last Visit', value: derived(customer.last && t(customer.last)), on: 'mobile' },
  ]

  const vehicleRecords: DetailRecord[] = owned.map((vehicle) => ({
    id: vehicle.plate,
    to: `/vehicle-detail?plate=${encodeURIComponent(vehicle.plate)}`,
    icon: isMobile ? undefined : 'Car',
    primary: vehicle.make,
    secondary: (
      <span className="inline-flex flex-wrap items-center gap-2">
        <PlateTag plate={vehicle.plate} />
        <span dir="ltr" className="font-mono">{vehicle.mileage}</span>
      </span>
    ),
    badge: <VehicleStatusBadge value={vehicle.status} />,
  }))

  const invoiceRecords: DetailRecord[] = billed.map((invoice) => ({
    id: invoice.id,
    to: `/invoice-detail?id=${encodeURIComponent(invoice.id)}`,
    primary: <MonoId id={invoice.id} />,
    secondary: t(invoice.due),
    meta: <Money sar={parseSar(invoice.amount)} className="text-[13px] font-semibold text-heading" />,
    badge: <InvoiceStatusBadge value={invoice.status} />,
  }))

  const historyColumns: Column<Job>[] = [
    { header: 'Job Card', cell: (job) => job.id, kind: 'id', to: (job) => `/job-detail?id=${encodeURIComponent(job.id)}` },
    { header: 'Vehicle', cell: (job) => job.veh },
    { header: 'Service', cell: (job) => t(job.svc.replace(/_/g, ' ')) },
    {
      header: 'Status',
      cell: (job) => <StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip>,
    },
  ]

  return (
    <>
      <DetailPage
        back={{ to: '/customers', label: 'Customers' }}
        title={customer.name}
        avatar={{ initial: customer.name.trim()[0] ?? '?' }}
        subtitle={isMobile && !hideContact ? <span dir="ltr">{customer.phone}</span> : undefined}
        meta={
          isMobile || hideContact
            ? undefined
            : [
                ...(customer.email
                  ? [{ icon: 'Mail', label: 'Email', value: customer.email, code: true }]
                  : []),
                { icon: 'Phone', label: 'Phone', value: customer.phone, code: true },
              ]
        }
        /* The design draws a "Loyal Customer" pill here. There is no loyalty
           column anywhere in the data model, so rendering it for every customer
           would be a label the record does not carry. The account type — which
           the record does carry — takes the slot. */
        status={
          !isMobile && customer.type ? (
            <StatusChip tone={customer.type === 'fleet' ? 'progress' : 'neutral'}>
              {t(customer.type === 'fleet' ? 'Fleet Account' : 'Individual')}
            </StatusChip>
          ) : undefined
        }
        actions={
          can('customers', 'e') || can('customers', 'd') || ((canBook || canJobCard) && !isMobile) ? (
            <>
              {canJobCard && !isMobile ? jobCardButton : null}
              {canBook && !isMobile ? bookButton : null}
              {can('customers', 'e') ? (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <Icon name="Pencil" size={14} />
                  <Bilingual inline en="Edit" />
                </Button>
              ) : null}
              {can('customers', 'd') ? (
                <Button variant="secondary" onClick={() => setDeleting(true)}>
                  <Icon name="Trash2" size={14} />
                  <Bilingual inline en="Delete" />
                </Button>
              ) : null}
            </>
          ) : undefined
        }
        summary={summary}
        summaryAlign="center"
        readOnly={can('customers', 'e') ? false : 'Read-only — your role can view this customer but not change it.'}
        timeline={
          activities.length > 0 && !isMobile ? (
            <ActivityFeed items={activities} title={t('Recent Activity')} />
          ) : undefined
        }
        comments={
          comments.length > 0 && !isMobile ? (
            <Comments items={comments} title={t('Notes')} />
          ) : undefined
        }
        attachments={
          linkedDocuments.files.length > 0 && !isMobile ? (
            <Attachments files={linkedDocuments.files} title={t('Documents')} onDownload={onDownloadDocument} />
          ) : undefined
        }
        related={[
          {
            id: 'vehicles',
            title: 'Vehicles',
            icon: 'Car',
            span: 'half',
            loading: vehicles.isLoading,
            records: vehicleRecords,
            empty: {
              icon: 'Car',
              title: 'No vehicles yet',
              description: 'Vehicles are added at check-in.',
            },
          },
          {
            id: 'invoices',
            title: 'Invoices',
            icon: 'Receipt',
            span: 'half',
            on: 'desktop',
            loading: invoices.isLoading,
            records: invoiceRecords,
            empty: {
              icon: 'Receipt',
              title: 'No invoices yet',
              description: 'Invoices are raised when a job is delivered.',
            },
          },
        ]}
        sections={[
          /* Finance F1-05: the customer's partner — identification, National
           * Address, receivable, payment term and credit limit. */
          {
            id: 'accounting',
            title: 'Accounting',
            icon: 'Landmark',
            children: <PartnerAccountingCard partnerId={customer.partnerId} side="customer" />,
          },
          {
            id: 'history',
            title: 'Service History',
            icon: 'History',
            on: 'desktop',
            children: (
              <DataTable
                caption="Service history for this customer"
                columns={historyColumns}
                rows={worked}
                rowKey={(job) => job.id}
                loading={jobs.isLoading}
                empty={
                  <div className="py-2 text-center text-[13px] text-muted">
                    {t('No job cards for this customer yet.')}
                  </div>
                }
              />
            ),
          },
        ]}
      />

      {isMobile && canJobCard ? (
        <BottomActionBar
          secondary={canBook ? { label: t('Book Appointment'), icon: 'CalendarPlus', onClick: () => setBooking(true) } : undefined}
        >
          <Button size="lg" className="flex-1" onClick={() => navigate(CHECK_IN_ROUTE)}>
            <Icon name="Plus" size={18} />
            <Bilingual inline en="New job card" ar="بطاقة عمل" subClassName="text-current opacity-80" />
          </Button>
        </BottomActionBar>
      ) : null}

      {booking ? (
        <AppointmentForm
          open
          onClose={() => setBooking(false)}
          prefill={{ customerName: customer.name, customerId: id }}
        />
      ) : null}

      {editing ? (
        <CustomerFormModal open onClose={() => setEditing(false)} customer={customer} />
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
            // Staying on the detail page of a record that no longer exists
            // would show a not-found panel a second later; go back to the list.
            navigate('/customers')
          }}
        />
      ) : null}
    </>
  )
}
