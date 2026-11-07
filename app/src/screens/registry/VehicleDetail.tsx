import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { DetailPage, type DetailRecord, type DetailSection, type DetailStat } from '@/components/shell/DetailPage'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Bilingual } from '@/components/ui/Bilingual'
import { MonoId } from '@/components/ui/MonoId'
import { CHECK_IN_ROUTE } from '@/data/design-nav'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { Skeleton } from '@/components/ui/States'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, parseSar } from '@/components/ui/Money'
import { ActivityFeed, type ActivityItem } from '@/components/ui/ActivityFeed'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { Comments, type Comment } from '@/components/ui/Comments'
import { MediaGallery, type MediaItem } from '@/components/ui/MediaGallery'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { useIsMobile } from '@/lib/useMediaQuery'
import { dateLocale, formatDate, DATE_TIME } from '@/lib/format'
import { MAX_PAGE_SIZE, useCollection, useDelete, useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { DocumentVerificationPanel } from './DocumentVerificationPanel'
import { VehicleExpiryPanel } from './VehicleExpiryPanel'
import { EstimateStatusBadge, VehicleStatusBadge } from './badges'
import { VehicleFormModal } from './VehicleForm'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { VehiclePartyFormModal } from './VehiclePartyForm'
import { ROLE_LABELS } from './vehicle-party-roles'
import { VehicleMaintenance } from './VehicleMaintenance'
import { VehiclePartWarranties } from '../workshop/PartWarrantyHistory'
import { maintenanceApi } from '@/data/repository'
import { derived, rowId } from './writes'

/** Vehicle 360 — `VehicleDetail.dc.html` and `.Mobile.dc.html`.
 *
 *  Desktop: the icon-tile header with plate and VIN, the stat strip, and two
 *  panels. Phone: the plate as the title, make and owner beneath it, two stats,
 *  and the job-card list — the mobile design's own composition.
 *
 *  Two departures from the prototype, each because the data does not exist:
 *
 *  - **Parts Replaced** is dropped: nothing links a part to a vehicle.
 *    `DIAG_PARTS` is the diagnostics workflow's fixed basket and is keyed to
 *    neither a job nor a vehicle.
 *  - The stat strip has three figures rather than four. "Total Spent" per
 *    vehicle is not derivable — invoices are raised against a customer, not a
 *    vehicle — so it is absent rather than guessed.
 *
 *  What replaces them is real and joined the way the mobile design itself
 *  joins it: the job cards raised against this vehicle, the estimates, and —
 *  since CC-04 put the reading history in the schema — the odometer readings
 *  the workshop has actually taken, newest first, with a rollback the
 *  supervisor overrode marked as such.
 *
 *  The Mileage Log the prototype drew is back, and it shows the readings
 *  rather than five plausible numbers: `odometer_readings` is written by the
 *  three capture points (check-in, walkaround, delivery) and a reading below
 *  the vehicle's highest earlier one is refused unless a supervisor overrode
 *  it with a reason.
 *
 *  `vin`/`mileageKm`/`customerId` and entity metadata are typed on
 *  `Repository` itself now (F-020), so `RowOf<'vehicles'>` already carries
 *  them. */
type Vehicle = RowOf<'vehicles'>
type Job = RowOf<'jobs'>
type VehicleParty = RowOf<'vehicleParties'>
type Reading = RowOf<'odometerReadings'>

/** Where a reading was taken — the server's three capture points, spelled the
 *  way the shop spells them. */
const READING_SOURCE: Record<Reading['source'], string> = {
  checkin: 'Check-in',
  walkaround: 'Walkaround',
  delivery: 'Delivery',
}

export function VehicleDetail() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [booking, setBooking] = useState(false)
  /* The party-roles panel: `null` closed, `{}` adding, `{ party }` editing. */
  const [partyModal, setPartyModal] = useState<{ party?: VehicleParty } | null>(null)
  const { confirm } = useModal()

  const ref = params.get('id') ?? params.get('plate') ?? ''

  /* Fetched by id, falling back to a server search on the plate for
   * `?plate=` links and fixture rows without an id — never `.find()` over
   * page 1 of the vehicle list, where a vehicle past row 25 was "not found"
   * after a reload (DEF-002). No ref shows the first vehicle. */
  const vehicles = useRecord('vehicles', ref, { naturalKey: (row) => row.plate })
  const vehicle = vehicles.data as Vehicle | undefined
  const vehicleMake = vehicle?.make ?? ''
  const vehicleOwner = vehicle?.owner ?? ''

  /* Jobs and estimates name the vehicle rather than link it, so the panels
   * search the server on the make (both search `vehicleLabel`) at the
   * page-size ceiling and keep the exact matches below. */
  const byVehicle = { q: vehicleMake, pageSize: MAX_PAGE_SIZE }
  const panelOpts = { enabled: Boolean(vehicleMake) }
  const jobs = useCollection('jobs', byVehicle, panelOpts)
  const estimates = useCollection('estimates', byVehicle, panelOpts)
  const remove = useDelete('vehicles')

  /* Party roles (V5-05) are joined by id, not searched by label like the jobs
   * and estimates above — the vehicle's key is known once the record loads. */
  const vehicleKey = vehicle ? (rowId(vehicle) ?? '') : ''
  const partiesQuery = useCollection(
    'vehicleParties',
    { filter: { vehicleId: vehicleKey }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(vehicleKey) },
  )
  const removeParty = useDelete('vehicleParties')
  const canEditParties = can('vehicles', 'e')
  const parties = partiesQuery.data ?? []

  const worked = (jobs.data ?? []).filter((row: Job) => vehicleMake && row.veh === vehicleMake)
  const quoted = (estimates.data ?? []).filter((row) => vehicleMake && row.veh === vehicleMake)

  /* The readings the workshop has taken on this car (CC-04). The server
   * filters them on the vehicle's own id: a screen that fetched every
   * reading and filtered it here would pull another tenant's rows into the
   * browser to drop them again. */
  const vehicleId = rowId(vehicle)
  const readings = useCollection(
    'odometerReadings',
    { filter: { vehicleId: vehicleId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(vehicleId) },
  )
  const readRows = (readings.data ?? []) as readonly Reading[]

  const activities: ActivityItem[] = useMemo(
    () =>
      vehicleMake
        ? worked.slice(0, 5).map((job) => ({
            id: `act-${job.id}`,
            icon: job.st === 'completed' ? 'CheckCircle' : 'Wrench',
            user: vehicleOwner,
            action: t(job.svc.replace(/_/g, ' ')),
            target: job.id,
            time: t(job.st.replace(/_/g, ' ')),
          }))
        : [],
    [worked, vehicleOwner, vehicleMake, t]
  )

  const attachments: AttachmentFile[] = useMemo(
    () =>
      vehicleMake
        ? [
            { id: 'att-1', name: 'registration_card.pdf', size: '1.5 MB', type: 'PDF' },
            { id: 'att-2', name: 'insurance_policy.pdf', size: '2.8 MB', type: 'PDF' },
            { id: 'att-3', name: 'vehicle_photo.jpg', size: '4.2 MB', type: 'Image' },
          ]
        : [],
    [vehicleMake]
  )

  const comments: Comment[] = useMemo(
    () =>
      vehicleMake
        ? worked.slice(0, 3).map((job) => ({
            id: `cmt-${job.id}`,
            author: vehicleOwner,
            text: `${t(job.svc.replace(/_/g, ' '))} — ${t(job.st.replace(/_/g, ' '))}`,
            time: t(job.pr),
          }))
        : [],
    [worked, vehicleOwner, vehicleMake, t]
  )

  const mediaItems: MediaItem[] = useMemo(
    () =>
      vehicleMake
        ? [
            { id: 'photo-1', src: '/images/vehicle-front.jpg', alt: t('Front view'), caption: t('Front view') },
            { id: 'photo-2', src: '/images/vehicle-side.jpg', alt: t('Side view'), caption: t('Side view') },
            { id: 'photo-3', src: '/images/vehicle-rear.jpg', alt: t('Rear view'), caption: t('Rear view') },
            { id: 'photo-4', src: '/images/vehicle-interior.jpg', alt: t('Interior'), caption: t('Interior') },
          ]
        : [],
    [vehicleMake, t]
  )

  if (vehicles.isLoading) return <DetailPage title={t('All Vehicles')} loading />

  if (vehicles.isError) {
    return (
      <DetailPage
        title={t('All Vehicles')}
        back={{ to: '/vehicles', label: 'Vehicles' }}
        error={{ message: vehicles.error?.message, onRetry: () => void vehicles.refetch() }}
      />
    )
  }

  if (!vehicle) {
    return (
      <DetailPage
        title={t('All Vehicles')}
        back={{ to: '/vehicles', label: 'Vehicles' }}
        notFound={{
          title: 'Vehicle not found',
          description: 'It may have been deleted, or the link is out of date.',
        }}
      />
    )
  }

  const id = vehicleId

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
    {
      label: 'Odometer',
      value: (
        <span dir="ltr" className="font-mono">
          {derived(vehicle.mileage)}
        </span>
      ),
      on: 'desktop',
    },
    { label: 'Total Jobs', value: worked.length, on: 'desktop' },
    { label: 'Last Service', value: derived(vehicle.last && t(vehicle.last)), on: 'desktop' },
    // The phone design shows two.
    {
      label: 'Mileage',
      value: (
        <span dir="ltr" className="font-mono">
          {derived(vehicle.mileage)}
        </span>
      ),
      on: 'mobile',
    },
    { label: 'Last Service', value: derived(vehicle.last && t(vehicle.last)), on: 'mobile' },
  ]

  const jobRecords: DetailRecord[] = worked.map((job) => ({
    id: job.id,
    to: `/job-detail?id=${encodeURIComponent(job.id)}`,
    primary: <MonoId id={job.id} />,
    secondary: t(job.svc.replace(/_/g, ' ')),
    badge: <StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip>,
  }))

  const estimateRecords: DetailRecord[] = quoted.map((estimate) => ({
    id: estimate.id,
    to: `/estimate-detail?id=${encodeURIComponent(estimate.id)}`,
    primary: <MonoId id={estimate.id} />,
    secondary: estimate.cust,
    meta: (
      <Money sar={parseSar(estimate.amount)} className="text-[13px] font-semibold text-heading" />
    ),
    badge: <EstimateStatusBadge value={estimate.status} />,
  }))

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

  /** The role's date window, shown left-to-right whichever way the UI reads. */
  const partyDates = (partyRow: VehicleParty): string => {
    if (partyRow.startDate && partyRow.endDate) return `${partyRow.startDate} – ${partyRow.endDate}`
    return partyRow.startDate ?? partyRow.endDate ?? ''
  }

  const partyRolesPanel = (
    <div className="flex flex-col gap-2">
      {partiesQuery.isLoading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <span className="sr-only" role="status">{t('Loading...')}</span>
        </div>
      ) : parties.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('No party roles recorded yet.')}</p>
      ) : (
        parties.map((partyRow: VehicleParty) => (
          <div
            key={partyRow._id}
            className="flex items-center gap-3 rounded-lg border border-border px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-heading">{t(ROLE_LABELS[partyRow.role])}</span>
                {partyRow.active ? (
                  <StatusChip tone="progress" icon={<Icon name="CheckCircle" size={12} />}>
                    {t('Active')}
                  </StatusChip>
                ) : (
                  <StatusChip tone="neutral">{t('Ended')}</StatusChip>
                )}
              </div>
              <div className="truncate text-[12px] text-muted">
                {partyRow.partyName ?? ''}
                {partyDates(partyRow) ? <span dir="ltr"> · {partyDates(partyRow)}</span> : null}
              </div>
            </div>
            {canEditParties ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={t('Edit role')}
                  onClick={() => setPartyModal({ party: partyRow })}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted hover:text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <Icon name="Pencil" size={14} />
                </button>
                <button
                  type="button"
                  aria-label={t('Remove role')}
                  onClick={() => void handleRemoveParty(partyRow)}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted hover:text-orange-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <Icon name="Trash2" size={14} />
                </button>
              </div>
            ) : null}
          </div>
        ))
      )}
      {canEditParties ? (
        <div>
          <Button variant="secondary" onClick={() => setPartyModal({})}>
            <Icon name="UserPlus" size={14} />
            <Bilingual inline en="Add role" />
          </Button>
        </div>
      ) : null}
    </div>
  )

  const detailSections: DetailSection[] = [
    /* MM-03, live builds only: the due dates are the server's calculation. */
    ...(maintenanceApi !== null && id
      ? [
          {
            id: 'maintenance',
            title: 'Next service due',
            icon: 'Wrench',
            span: 'full' as const,
            children: <VehicleMaintenance vehicleId={id} canEdit={can('vehicles', 'e')} />,
          } satisfies DetailSection,
        ]
      : []),
    {
      id: 'party-roles',
      title: 'Party roles',
      icon: 'Users',
      span: 'half',
      children: partyRolesPanel,
    },
    {
      /* The day each paper runs out. It sits beside the verification panel
       * and answers a different question: the verification panel says whether
       * anybody has checked the paper, this one says when it ends. */
      id: 'expiry',
      title: 'Expiry dates',
      icon: 'CalendarClock',
      on: 'desktop' as const,
      span: 'full' as const,
      children: <VehicleExpiryPanel vehicleId={rowId(vehicle)} />,
    },
    {
      /* The paper behind the car: what has been checked, by whom, and what
       * the official source would say if the workshop could reach one. */
      id: 'verification',
      title: 'Document verification',
      icon: 'ShieldCheck',
      on: 'desktop' as const,
      span: 'full' as const,
      children: <DocumentVerificationPanel subjectKind="vehicle" subjectId={rowId(vehicle)} />,
    },
    ...(mediaItems.length > 0 && !isMobile
      ? [
          {
            id: 'photos',
            title: 'Vehicle Photos',
            icon: 'Camera',
            on: 'desktop' as const,
            span: 'full' as const,
            children: <MediaGallery items={mediaItems} columns={4} />,
          } satisfies DetailSection,
        ]
      : []),
    /* GL-07: the parts fitted to this car, when each one's warranty ends, and
     * the new/old part photos from the job card. Keyed by the vehicle's own
     * id — a fixture row without one has no history to read, so the section is
     * absent rather than empty-by-guess, and a role without `jobcards:v`
     * (where the cover is read) does not see it. */
    ...(vehicle._id && can('jobcards', 'v')
      ? [
          {
            id: 'part-warranties',
            title: 'Part Warranties',
            icon: 'ShieldCheck',
            span: 'full' as const,
            children: <VehiclePartWarranties vehicleId={vehicle._id} />,
          } satisfies DetailSection,
        ]
      : []),
  ]

  /* One row per reading, newest first — the server sorts them that way. The
   * reading is the figure; where it was taken and when, the line under it;
   * and a reading a supervisor overrode says so, in the attention tone, with the reason
   * they gave, because a lower number on a car's record is a question and the
   * answer belongs next to it. */
  const odometerRecords: DetailRecord[] = readRows.map((reading) => ({
    id: reading._id ?? `${reading.source}-${reading.recordedAt ?? ''}`,
    primary: (
      <span dir="ltr" className="font-mono">
        {`${new Intl.NumberFormat(dateLocale(language)).format(reading.km)} ${t('km')}`}
      </span>
    ),
    secondary: `${t(READING_SOURCE[reading.source])} · ${formatDate(
      reading.recordedAt ?? reading._createdAt ?? '',
      language,
      DATE_TIME,
    )}`,
    meta:
      reading.flagged && reading.overrideReason ? (
        <span className="max-w-[14rem] truncate text-xs text-muted" title={reading.overrideReason}>
          {reading.overrideReason}
        </span>
      ) : undefined,
    badge: reading.flagged ? (
      <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
        {t('Rollback override')}
      </StatusChip>
    ) : undefined,
  }))

  return (
    <>
      <DetailPage
        back={{ to: '/vehicles', label: 'Vehicles' }}
        /* The phone design leads with the plate; the desktop one leads with the
           make and carries the plate in the detail line. */
        title={isMobile ? vehicle.plate : vehicle.make}
        titleCode={isMobile}
        subtitle={isMobile ? `${vehicle.make} · ${vehicle.owner}` : undefined}
        avatar={{ icon: 'Car' }}
        meta={
          isMobile
            ? undefined
            : [
                { icon: 'Hash', label: 'Plate', value: vehicle.plate, code: true },
                { icon: 'User', label: 'Owner', value: vehicle.owner },
                ...(vehicle.vin
                  ? [{ icon: 'Key', label: 'VIN', value: vehicle.vin, code: true }]
                  : []),
              ]
        }
        status={<VehicleStatusBadge value={vehicle.status} />}
        actions={
          can('vehicles', 'e') || can('vehicles', 'd') || ((canBook || canJobCard) && !isMobile) ? (
            <>
              {canJobCard && !isMobile ? jobCardButton : null}
              {canBook && !isMobile ? bookButton : null}
              {can('vehicles', 'e') ? (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <Icon name="Pencil" size={14} />
                  <Bilingual inline en="Edit" />
                </Button>
              ) : null}
              {can('vehicles', 'd') ? (
                <Button variant="secondary" onClick={() => setDeleting(true)}>
                  <Icon name="Trash2" size={14} />
                  <Bilingual inline en="Delete" />
                </Button>
              ) : null}
            </>
          ) : undefined
        }
        summary={summary}
        readOnly={
          can('vehicles', 'e')
            ? false
            : 'Read-only — your role can view this vehicle but not change it.'
        }
        timeline={
          activities.length > 0 && !isMobile ? (
            <ActivityFeed items={activities} title={t('Service History')} />
          ) : undefined
        }
        comments={
          comments.length > 0 && !isMobile ? (
            <Comments items={comments} title={t('Notes')} />
          ) : undefined
        }
        attachments={
          attachments.length > 0 && !isMobile ? (
            <Attachments files={attachments} title={t('Documents')} />
          ) : undefined
        }
        sections={detailSections}
        related={[
          {
            id: 'jobs',
            title: 'Latest Job Cards',
            icon: 'Wrench',
            span: 'half',
            loading: jobs.isLoading,
            records: jobRecords,
            empty: {
              icon: 'Wrench',
              title: 'No job cards yet',
              description: 'A job card is raised at check-in.',
            },
          },
          {
            id: 'estimates',
            title: 'Estimates',
            icon: 'FileText',
            span: 'half',
            on: 'desktop',
            loading: estimates.isLoading,
            records: estimateRecords,
            empty: {
              icon: 'FileText',
              title: 'No estimates yet',
              description: 'Estimates are raised after inspection.',
            },
          },
          {
            id: 'odometer',
            title: 'Odometer History',
            icon: 'Gauge',
            span: 'full',
            loading: readings.isLoading,
            records: odometerRecords,
            empty: {
              icon: 'Gauge',
              title: 'No odometer readings yet',
              description: 'A reading is recorded at check-in, at a walkaround and at delivery.',
            },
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
          prefill={{ customerName: vehicle.owner, customerId: vehicle.customerId ?? undefined, plate: vehicle.plate }}
        />
      ) : null}

      {editing ? (
        <VehicleFormModal open onClose={() => setEditing(false)} vehicle={vehicle} />
      ) : null}

      {partyModal && vehicleKey ? (
        <VehiclePartyFormModal
          open
          onClose={() => setPartyModal(null)}
          vehicleId={vehicleKey}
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
              <Consequence count={worked.length} label="Job cards keep this vehicle's history" />
              <Consequence label="The owner's customer record is not affected" />
            </>
          }
          onConfirm={async () => {
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id })
            toast.show({ title: t('Vehicle deleted'), description: vehicle.plate })
            navigate('/vehicles')
          }}
        />
      ) : null}
    </>
  )
}
