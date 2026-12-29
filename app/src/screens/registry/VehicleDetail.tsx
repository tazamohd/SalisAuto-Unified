// Design: project/workshop-flow/VehicleProfile.dc.html
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MaybeHiddenMoney } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { downloadDocument, useLinkedDocuments } from '@/data/linked-documents'
import { isLive, maintenanceApi, type DeclinedJobRow } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useDelete, useEntity, useRecord, useWholeCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceMoney } from '@/screens/finance/money'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { VehiclePartWarranties } from '../workshop/PartWarrantyHistory'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { DocumentVerificationPanel } from './DocumentVerificationPanel'
import { VehicleExpiryPanel } from './VehicleExpiryPanel'
import { EstimateStatusBadge, VehicleStatusBadge } from './badges'
import { VehicleFormModal } from './VehicleForm'
import { VehiclePartyFormModal } from './VehiclePartyForm'
import { ROLE_LABELS } from './vehicle-party-roles'
import { VehicleMaintenance } from './VehicleMaintenance'
import { DeferredReminder, ServiceSuggestion, useVehicleReminders } from './VehicleReminders'
import { TransferOwnerModal } from './TransferOwnerModal'
import {
  DEFERRED_OPEN,
  DeferredWork,
  Km,
  OdometerReadings,
  Panel,
  PartyRoles,
  ServiceHistory,
  SpecGrid,
  type JobWithKm,
  type VehicleWithParts,
} from './vehicle-detail-parts'
import { jobIsForCar, labelledForCar, type CarLink } from './same-record'
import { rowId } from './writes'

/** Vehicle profile — one car's page, drawn to
 *  `VehicleProfile{,.Mobile}.dc.html` (the canvas's name; the registry's is
 *  `VehicleDetail`, at `/vehicle-detail`).
 *
 *  Desktop: breadcrumb (Vehicles, the owner, the car) with Edit and Delete;
 *  the identity card — icon tile, make, plate, owner and VIN — with the one
 *  orange action «بطاقة عمل · New job card», which opens the form with this
 *  car and its owner filled in, and «نقل الملكية · Transfer owner»; then the main column (deferred
 *  work, service history) beside the aside (documents and expiry, specs,
 *  next service due, odometer readings). Phone: the shell's app bar titled
 *  with the make, then `PhoneBoard`'s `h1` (make, with plate and owner under
 *  it), the VIN card, deferred work, documents, service history and next
 *  service, over a `BottomActionBar` whose primary is the new job card.
 *
 *  Where each panel comes from:
 *
 *  - **Deferred work** — `declinedJobs` still open for follow-up, joined through
 *    their job card or estimate; absent when there are none, and for a role
 *    without `estimates:v`. Each line shows the reminder set for it or the
 *    button that sets one (live builds). Nothing sets one by itself.
 *  - **Service history** — the job cards raised against this car, newest
 *    first; each opens to the card's approved work lines (live builds) and a
 *    link to the card. The amount is the total of the card's issued invoices,
 *    read through the owner's `customerId`; a card with none shows no amount.
 *  - **Documents & expiry** — `VehicleExpiryPanel` (MM-02), the server's own
 *    count of days left, with a text or WhatsApp to the owner when a paper is
 *    close to its date; the verification panel beside it (G-03) is kept.
 *  - **Specs** — the label's parts, the odometer, and the engine, gearbox,
 *    colour, fuel, oil and tyre size staff recorded on the vehicle form.
 *  - **Suggestion only** — a forecast from the car's own readings, drawn when
 *    they support one (`service-forecast.ts`).
 *  - **Odometer** — the readings the workshop actually took (CC-04).
 *
 *  Kept from the screen before the port, because the boards do not draw them
 *  and they are what this screen was for: Book appointment, Edit, Delete, the
 *  estimates, party roles, part warranties, document verification and the
 *  filed documents. */
type Invoice = RowOf<'invoices'>
type VehicleParty = RowOf<'vehicleParties'>
type Reading = RowOf<'odometerReadings'>

/** Invoices that bill nobody: never issued, or voided. */
const NOT_BILLED = new Set(['draft', 'cancelled', 'rejected'])

export function VehicleDetail() {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { confirm } = useModal()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [booking, setBooking] = useState(false)
  const [openingCard, setOpeningCard] = useState(false)
  const [transferring, setTransferring] = useState(false)
  /* The party-roles panel: `null` closed, `{}` adding, `{ party }` editing. */
  const [partyModal, setPartyModal] = useState<{ party?: VehicleParty } | null>(null)

  const ref = params.get('id') ?? params.get('plate') ?? ''

  /* Fetched by id, falling back to a server search on the plate for
   * `?plate=` links and fixture rows without an id — never `.find()` over
   * page 1 of the vehicle list, where a vehicle past row 25 was "not found"
   * after a reload (DEF-002). Against the server a link that names none reads none: the first on file is
   * a record nobody chose (API-043). */
  const vehicles = useRecord('vehicles', ref, { naturalKey: (row) => row.plate, orFirst: !isLive })
  const vehicle = vehicles.data as VehicleWithParts | undefined
  const vehicleMake = vehicle?.make ?? ''
  const vehicleId = rowId(vehicle)
  const customerId = vehicle?.customerId ?? ''

  /* A job card is linked to the vehicle, unless it was opened with a label
   * only; those are found by a search on the make. Estimates and declined lines
   * reach the vehicle through their job card, or by the same label. What each
   * read brings back is then matched in `same-record`: another customer's car
   * of the same make is not this car. All pages are read, because a card missing
   * from these lists is taken to be another car's. */
  const byLabel = { q: vehicleMake, sort: 'createdAt:desc' }
  const canSeeJobs = can('jobcards', 'v')
  const canSeeEstimates = can('estimates', 'v')
  const linkedJobs = useWholeCollection(
    'jobs',
    { filter: { vehicleId: vehicleId ?? '' }, sort: 'createdAt:desc' },
    { enabled: Boolean(vehicleId) && canSeeJobs },
  )
  const labelledJobs = useWholeCollection('jobs', byLabel, { enabled: Boolean(vehicleMake) && canSeeJobs })
  const estimates = useWholeCollection('estimates', byLabel, { enabled: Boolean(vehicleMake) && canSeeEstimates })
  const declined = useWholeCollection('declinedJobs', byLabel, { enabled: Boolean(vehicleMake) && canSeeEstimates })
  /* An invoice carries the job card's own id, so the owner's invoices give
   * each card in the history what was billed for it. */
  const invoices = useCollection(
    'invoices',
    { filter: { customerId }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(customerId) && can('invoices', 'v') },
  )
  const remove = useDelete('vehicles')

  /* Party roles (V5-05) and readings (CC-04) are filtered on the server by
   * the vehicle's own id: fetching every row to filter it here would pull
   * another tenant's rows into the browser to drop them again. */
  const partiesQuery = useCollection(
    'vehicleParties',
    { filter: { vehicleId: vehicleId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(vehicleId) },
  )
  const removeParty = useDelete('vehicleParties')
  const readings = useCollection(
    'odometerReadings',
    { filter: { vehicleId: vehicleId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(vehicleId) },
  )

  const reminders = useVehicleReminders(vehicleId)
  /* Only for the WhatsApp message, so only for a role shown the number. */
  const ownerRecord = useEntity(
    'customers',
    customerId && can('customers', 'v') && !fieldHidden('Customer contact details') ? customerId : undefined,
  )

  /* The papers actually filed against this car through Document Management;
   * nothing is invented when none have been uploaded. */
  const linkedDocuments = useLinkedDocuments('vehicle', vehicleId, can('admin', 'v'))

  const backTo = '/vehicles'
  const title = t('All Vehicles')

  /* Loading, error and not-found share the frame the loaded profile uses, so
   * the header and the way back are where they will be once it arrives. */
  const frame = (
    body: ReactNode,
    opts?: { heading?: string; subtitle?: ReactNode; bar?: ReactNode; crumbs?: ReactNode; actions?: ReactNode },
  ) =>
    isMobile ? (
      /* `heading` is the car's make and `title` is already translated, so
       * neither is a dictionary key. */
      <PhoneBoard title={opts?.heading ?? title} recordTitle subtitle={opts?.subtitle} actionBar={opts?.bar}>
        {body}
      </PhoneBoard>
    ) : (
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm text-muted">
            <Link to={backTo} className="text-muted no-underline hover:text-salis-blue">
              {t('Vehicles')}
            </Link>
            <span aria-hidden>/</span>
            {opts?.crumbs ?? (
              <span aria-current="page" className="truncate font-semibold text-heading">
                {title}
              </span>
            )}
          </nav>
          {opts?.actions}
        </div>
        {body}
      </div>
    )

  if (vehicles.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)

  if (vehicles.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={vehicles.error?.message} onRetry={() => void vehicles.refetch()} />
      </Card>,
    )
  }

  if (!vehicle) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Search"
          title={ref ? 'Vehicle not found' : 'No vehicle chosen'}
          description={
            ref ? 'It may have been deleted, or the link is out of date.' : 'Open one from the list of vehicles.'
          }
          action={
            <Link to={backTo} className="text-sm font-semibold text-salis-blue no-underline">
              {t('Vehicles')}
            </Link>
          }
        />
      </Card>,
    )
  }

  const car: CarLink = { id: vehicleId, label: vehicleMake, customerId, owner: vehicle.owner }
  const jobReads = [linkedJobs, labelledJobs]
  const jobsRead = {
    loading: jobReads.some((read) => read.isLoading),
    error: jobReads.find((read) => read.isError)?.error ?? null,
    retry: () => jobReads.forEach((read) => read.isError && void read.refetch()),
  }
  const found = new Map<string, JobWithKm>()
  for (const row of jobReads.flatMap((read) => (read.data ?? []) as readonly JobWithKm[])) {
    if (jobIsForCar(row, car)) found.set(row.id, row)
  }
  const worked = [...found.values()].sort((a, b) => (b._createdAt ?? '').localeCompare(a._createdAt ?? ''))
  const workedIds = new Set(worked.map((row) => row._id))
  /* A role that may not read job cards cannot follow the link, so there the
   * label and the customer decide. */
  const forThisCar = (jobCardId: string | null | undefined, row: { label: string; customerId?: string | null; name: string }) =>
    jobCardId && canSeeJobs ? workedIds.has(jobCardId) : labelledForCar(row, car)
  const quoted = (estimates.data ?? []).filter((row) =>
    forThisCar(row.jobCardId, { label: row.veh, customerId: row.customerId, name: row.cust }),
  )
  const quotedIds = new Set(quoted.map((row) => row._id))
  const deferred = ((declined.data ?? []) as readonly DeclinedJobRow[]).filter(
    (row) =>
      DEFERRED_OPEN.has(row.status) &&
      (quotedIds.has(row.estimateId) || forThisCar(row.jobCardId, { label: row.vehicle, name: row.customer })),
  )
  const billed = new Map<string, number>()
  for (const invoice of (invoices.data ?? []) as readonly Invoice[]) {
    if (!invoice.jobCardId || NOT_BILLED.has(invoice.status)) continue
    billed.set(invoice.jobCardId, (billed.get(invoice.jobCardId) ?? 0) + invoiceMoney(invoice).totalHalalas)
  }
  const readRows = (readings.data ?? []) as readonly Reading[]

  const canEdit = can('vehicles', 'e')
  const canDelete = can('vehicles', 'd')
  const canBook = can('appointments', 'c')
  const canJobCard = can('jobcards', 'c')
  const ownerTo = vehicle.customerId
    ? `/customer-detail?id=${encodeURIComponent(vehicle.customerId)}`
    : vehicle.owner
      ? `/customer-detail?name=${encodeURIComponent(vehicle.owner)}`
      : null
  const ownerLink = (className: string) =>
    ownerTo ? (
      <Link to={ownerTo} className={className}>
        {vehicle.owner}
      </Link>
    ) : null

  async function handleRemoveParty(partyRow: VehicleParty) {
    const agreed = await confirm({
      title: t('Remove role?'),
      description: t(ROLE_LABELS[partyRow.role]),
      icon: 'Trash2',
      confirmLabel: t('Remove'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    const partyRowId = rowId(partyRow)
    if (!partyRowId) return
    try {
      await removeParty.mutateAsync({ id: partyRowId })
      toast.show({ title: t('Role removed'), description: vehicle?.plate ?? '' })
    } catch (cause) {
      toast.show({
        title: t('Remove failed'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
    }
  }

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

  // ── Panels shared by both compositions ───────────────────────────────────
  const readOnly = canEdit ? null : (
    <ReadOnlyNotice message={t('Read-only — your role can view this vehicle but not change it.')} />
  )
  const deferredCard = canSeeEstimates ? (
    <DeferredWork
      rows={deferred}
      reminder={
        vehicleId
          ? (row) => (
              <DeferredReminder
                row={row}
                vehicleId={vehicleId}
                currentKm={vehicle.mileageKm}
                reminders={reminders.data}
                failed={reminders.isError}
                canAdd={can('vehicles', 'c')}
              />
            )
          : undefined
      }
    />
  ) : null
  const history = canSeeJobs ? (
    <ServiceHistory
      jobs={worked}
      billed={billed}
      loading={jobsRead.loading}
      error={jobsRead.error}
      onRetry={jobsRead.retry}
    />
  ) : null
  const documentsPanel = (
    <Panel title="Documents & expiry">
      <VehicleExpiryPanel vehicleId={vehicleId} ownerId={customerId} ownerPhone={ownerRecord.data?.phone} />
    </Panel>
  )
  /* MM-03, live builds only: the due dates are the server's calculation. */
  const maintenancePanel =
    maintenanceApi !== null && vehicleId ? (
      <Panel title="Next service due">
        <VehicleMaintenance vehicleId={vehicleId} canEdit={canEdit} />
      </Panel>
    ) : null
  const suggestion =
    maintenanceApi !== null && vehicleId ? (
      <ServiceSuggestion
        vehicleId={vehicleId}
        points={readRows.map((row) => ({ km: row.km, at: row.recordedAt ?? row._createdAt ?? '', flagged: row.flagged }))}
        reminders={reminders.data}
      />
    ) : null
  const bookButton = canBook ? (
    <Button variant="secondary" onClick={() => setBooking(true)}>
      <Icon name="CalendarPlus" size={16} />
      {t('Book Appointment')}
    </Button>
  ) : null
  const transferButton = canEdit ? (
    <Button variant="secondary" onClick={() => setTransferring(true)}>
      <Icon name="ArrowLeftRight" size={16} />
      {t('Transfer owner')}
    </Button>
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
      {openingCard ? (
        <JobCardForm
          open
          onClose={() => setOpeningCard(false)}
          prefill={{ customerName: vehicle.owner, customerId: vehicle.customerId ?? undefined, vehicleId }}
        />
      ) : null}
      {transferring ? (
        <TransferOwnerModal
          onClose={() => setTransferring(false)}
          vehicleId={vehicleId}
          plate={vehicle.plate}
          ownerId={customerId}
          ownerName={vehicle.owner}
        />
      ) : null}
      {booking ? (
        <AppointmentForm
          open
          onClose={() => setBooking(false)}
          prefill={{ customerName: vehicle.owner, customerId: vehicle.customerId ?? undefined, plate: vehicle.plate }}
        />
      ) : null}
      {editing ? <VehicleFormModal open onClose={() => setEditing(false)} vehicle={vehicle} /> : null}
      {partyModal && vehicleId ? (
        <VehiclePartyFormModal
          open
          onClose={() => setPartyModal(null)}
          vehicleId={vehicleId}
          vehiclePlate={vehicle.plate}
          party={partyModal.party}
        />
      ) : null}
      {deleting ? (
        <DeleteRecordModal
          open
          onClose={() => setDeleting(false)}
          kind="Vehicle"
          name={vehicle.plate}
          code
          consequences={
            <>
              <Consequence
                count={canSeeJobs && !jobsRead.loading && !jobsRead.error ? worked.length : undefined}
                label="Job cards keep this vehicle's history" />
              <Consequence label="The owner's customer record is not affected" />
            </>
          }
          onConfirm={async () => {
            if (!vehicleId) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id: vehicleId })
            toast.show({ title: t('Vehicle deleted'), description: vehicle.plate })
            navigate(backTo)
          }}
        />
      ) : null}
    </>
  )

  if (isMobile) {
    /* The board's VIN card: the VIN, then what the record knows of the car
     * and its odometer on one line. */
    const facts = [
      ...(vehicle.engine || vehicle.gearbox || vehicle.colour
        ? [vehicle.engine, vehicle.gearbox, vehicle.colour]
        : [vehicle.vehicleBrand, vehicle.vehicleSeries, vehicle.vehicleModel]),
    ]
      .filter(Boolean)
      .join(' · ')
    return (
      <>
        {frame(
          <>
            {readOnly}
            <Card className="flex flex-col gap-1 px-4 py-3">
              {vehicle.vin ? (
                <>
                  <span className="text-xs text-muted">{t('VIN')}</span>
                  <span
                    dir="ltr"
                    className="text-start font-mono text-[15px] font-semibold text-heading [overflow-wrap:anywhere] rtl:text-end"
                  >
                    {vehicle.vin}
                  </span>
                </>
              ) : null}
              <span className="flex flex-wrap items-center gap-x-1 text-xs text-muted">
                <VehicleStatusBadge value={vehicle.status} />
                {facts ? <span>{` · ${facts}`}</span> : null}
                {vehicle.mileageKm != null ? (
                  <>
                    <span aria-hidden>·</span>
                    <Km km={vehicle.mileageKm} />
                  </>
                ) : null}
              </span>
            </Card>
            {deferredCard}
            {documentsPanel}
            {history}
            {maintenancePanel}
            {suggestion}
            {canBook || canEdit || canDelete ? (
              <div className="flex flex-wrap gap-2">
                {bookButton}
                {transferButton}
                {manageButtons}
              </div>
            ) : null}
          </>,
          {
            heading: vehicle.make,
            subtitle: (
              <>
                <span dir="ltr" className="font-mono">
                  {vehicle.plate}
                </span>
                {vehicle.owner ? ` · ${vehicle.owner}` : null}
              </>
            ),
            bar: canJobCard ? (
              <Button className="min-h-[52px] w-full" onClick={() => setOpeningCard(true)}>
                {`+ ${t('New job card')}`}
              </Button>
            ) : undefined,
          },
        )}
        {modals}
      </>
    )
  }

  const estimatesPanel = canSeeEstimates ? (
    <Panel
      title="Estimates"
      aside={
        <span dir="ltr" className="text-xs text-muted">
          {quoted.length}
        </span>
      }
    >
      {estimates.isLoading || jobsRead.loading ? (
        <Loading label={t('Loading...')} />
      ) : estimates.isError || jobsRead.error ? (
        <ErrorState
          description={(estimates.error ?? jobsRead.error)?.message}
          onRetry={() => {
            if (estimates.isError) void estimates.refetch()
            jobsRead.retry()
          }}
        />
      ) : quoted.length === 0 ? (
        <EmptyState icon="FileText" title="No estimates yet" description="Estimates are raised after inspection." />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {quoted.map((estimate) => (
            <li key={estimate.id} className="border-t border-border">
              <Link
                to={`/estimate-detail?id=${encodeURIComponent(estimate.id)}`}
                className="flex min-h-14 items-center gap-3 text-body no-underline hover:text-salis-blue"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <MonoId id={estimate.id} />
                  <span className="truncate text-xs text-muted">{estimate.cust}</span>
                </span>
                <MaybeHiddenMoney amount={estimate.amount} className="text-[13px] font-semibold text-heading" />
                <EstimateStatusBadge value={estimate.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  ) : null

  return (
    <>
      {frame(
        <>
          {readOnly}
          <Card className="flex flex-wrap items-center gap-4 px-6 py-5">
            <span
              aria-hidden
              className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-xl bg-chip text-heading"
            >
              <Icon name="Car" size={34} />
            </span>
            <span className="flex min-w-[260px] flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2.5">
                <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading">{vehicle.make}</h1>
                <PlateTag plate={vehicle.plate} className="border-2 border-body px-3 py-1 text-[15px]" />
                <VehicleStatusBadge value={vehicle.status} />
              </span>
              <span className="flex flex-wrap items-center gap-x-1 text-sm text-muted">
                {vehicle.owner ? (
                  <>
                    <span>{t('Owner')}</span>
                    {ownerLink('font-semibold text-link no-underline hover:text-salis-blue')}
                  </>
                ) : null}
                {vehicle.vin ? (
                  <>
                    {vehicle.owner ? <span aria-hidden>·</span> : null}
                    <span>{t('VIN')}</span>
                    <span dir="ltr" className="font-mono text-heading">
                      {vehicle.vin}
                    </span>
                  </>
                ) : null}
              </span>
            </span>
            <span className="flex flex-wrap gap-2">
              {bookButton}
              {transferButton}
              {canJobCard ? (
                <Button onClick={() => setOpeningCard(true)}>{`+ ${t('New job card')}`}</Button>
              ) : null}
            </span>
          </Card>
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
              {deferredCard}
              {history}
              {estimatesPanel}
              <PartyRoles
                parties={partiesQuery.data ?? []}
                loading={partiesQuery.isLoading}
                canEdit={canEdit}
                onAdd={() => setPartyModal({})}
                onEdit={(party) => setPartyModal({ party })}
                onRemove={(party) => void handleRemoveParty(party)}
              />
              {/* GL-07: the parts fitted to this car and when each warranty
                  ends, keyed by the vehicle's own id; a role without
                  `jobcards:v` (where the cover is read) does not see it. */}
              {vehicle._id && can('jobcards', 'v') ? (
                <Panel title="Part Warranties">
                  <VehiclePartWarranties vehicleId={vehicle._id} />
                </Panel>
              ) : null}
            </div>
            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
              {documentsPanel}
              <SpecGrid vehicle={vehicle} />
              {maintenancePanel}
              {suggestion}
              <OdometerReadings readings={readRows} loading={readings.isLoading} />
              <Panel title="Document verification">
                <DocumentVerificationPanel subjectKind="vehicle" subjectId={vehicleId} />
              </Panel>
              {linkedDocuments.files.length > 0 ? (
                <Attachments files={linkedDocuments.files} title={t('Documents')} onDownload={onDownloadDocument} />
              ) : null}
            </div>
          </div>
        </>,
        {
          crumbs: (
            <>
              {vehicle.owner && ownerTo ? (
                <>
                  {ownerLink('text-muted no-underline hover:text-salis-blue')}
                  <span aria-hidden>/</span>
                </>
              ) : null}
              <span aria-current="page" className="truncate font-semibold text-heading">
                {`${vehicle.make} · ${vehicle.plate}`}
              </span>
            </>
          ),
          actions: canEdit || canDelete ? <span className="flex gap-2">{manageButtons}</span> : undefined,
        },
      )}
      {modals}
    </>
  )
}
