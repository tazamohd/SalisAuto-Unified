import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DetailPage, type DetailRecord, type DetailStat } from '@/components/shell/DetailPage'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, parseSar } from '@/components/ui/Money'
import { ActivityFeed, type ActivityItem } from '@/components/ui/ActivityFeed'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { Comments, type Comment } from '@/components/ui/Comments'
import { MediaGallery, type MediaItem } from '@/components/ui/MediaGallery'
import { useToast } from '@/components/ui/Toast'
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
    primary: <span dir="ltr">{job.id}</span>,
    secondary: t(job.svc.replace(/_/g, ' ')),
    badge: <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />,
  }))

  const estimateRecords: DetailRecord[] = quoted.map((estimate) => ({
    id: estimate.id,
    to: `/estimate-detail?id=${encodeURIComponent(estimate.id)}`,
    primary: <span dir="ltr">{estimate.id}</span>,
    secondary: estimate.cust,
    meta: (
      <Money sar={parseSar(estimate.amount)} className="text-[13px] font-semibold text-heading" />
    ),
    badge: <EstimateStatusBadge value={estimate.status} />,
  }))

  /* One row per reading, newest first — the server sorts them that way. The
   * reading is the figure; where it was taken and when, the line under it;
   * and a reading a supervisor overrode says so, in orange, with the reason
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
        <span className="max-w-[14rem] truncate text-[11px] text-muted" title={reading.overrideReason}>
          {reading.overrideReason}
        </span>
      ) : undefined,
    badge: reading.flagged ? (
      <Badge background="var(--tint-orange)" color="var(--salis-orange)">
        <span className="inline-flex items-center gap-1">
          <Icon name="AlertTriangle" size={12} />
          {t('Rollback override')}
        </span>
      </Badge>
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
          can('vehicles', 'e') || can('vehicles', 'd') ? (
            <>
              {can('vehicles', 'e') ? (
                <Button variant="subtle" onClick={() => setEditing(true)}>
                  <Icon name="Pencil" size={14} />
                  {t('Edit')}
                </Button>
              ) : null}
              {can('vehicles', 'd') ? (
                <Button variant="subtle" onClick={() => setDeleting(true)}>
                  <Icon name="Trash2" size={14} />
                  {t('Delete')}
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
        sections={[
          {
            /* The day each paper runs out. It sits beside the verification
             * panel and answers a different question: the verification panel
             * says whether anybody has checked the paper, this one says when
             * it ends. */
            id: 'expiry',
            title: 'Expiry dates',
            icon: 'CalendarClock',
            on: 'desktop' as const,
            span: 'full' as const,
            children: <VehicleExpiryPanel vehicleId={rowId(vehicle)} />,
          },
          {
            /* The paper behind the car: what has been checked, by whom, and
             * what the official source would say if the workshop could reach
             * one. It sits with the documents rather than replacing them —
             * the attachments above are the files, this is their standing. */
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
                },
              ]
            : []),
        ]}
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

      {editing ? (
        <VehicleFormModal open onClose={() => setEditing(false)} vehicle={vehicle} />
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
