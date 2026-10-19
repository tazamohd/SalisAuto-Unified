import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DetailPage, type DetailRecord, type DetailSection, type DetailStat } from '@/components/shell/DetailPage'
import { StatusBadge } from '@/components/ui/Badge'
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
import { MAX_PAGE_SIZE, useCollection, useDelete, useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { EstimateStatusBadge, VehicleStatusBadge } from './badges'
import { VehicleFormModal } from './VehicleForm'
import { VehiclePartyFormModal } from './VehiclePartyForm'
import { ROLE_LABELS } from './vehicle-party-roles'
import { derived, rowId } from './writes'

/** Vehicle 360 — `VehicleDetail.dc.html` and `.Mobile.dc.html`.
 *
 *  Desktop: the icon-tile header with plate and VIN, the stat strip, and two
 *  panels. Phone: the plate as the title, make and owner beneath it, two stats,
 *  and the job-card list — the mobile design's own composition.
 *
 *  Three departures from the prototype, each because the data does not exist:
 *
 *  - **Mileage Log** is dropped. The design plots five historical odometer
 *    readings; a vehicle row carries one number, `mileageKm`, and there is no
 *    reading history anywhere in the schema. Five plausible earlier numbers
 *    would be invented data on a screen whose whole purpose is the record.
 *  - **Parts Replaced** is dropped, for the same reason: nothing links a part
 *    to a vehicle. `DIAG_PARTS` is the diagnostics workflow's fixed basket and
 *    is keyed to neither a job nor a vehicle.
 *  - The stat strip has three figures rather than four. "Total Spent" per
 *    vehicle is not derivable — invoices are raised against a customer, not a
 *    vehicle — so it is absent rather than guessed.
 *
 *  What replaces them is real and joined the way the mobile design itself
 *  joins it: the job cards raised against this vehicle, and the estimates.
 *
 *  `vin`/`mileageKm`/`customerId` and entity metadata are typed on
 *  `Repository` itself now (F-020), so `RowOf<'vehicles'>` already carries
 *  them. */
type Vehicle = RowOf<'vehicles'>
type Job = RowOf<'jobs'>
type VehicleParty = RowOf<'vehicleParties'>

export function VehicleDetail() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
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

  const id = rowId(vehicle)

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
        <p className="text-[13px] text-muted">{t('Loading...')}</p>
      ) : parties.length === 0 ? (
        <p className="text-[13px] text-muted">{t('No party roles recorded yet.')}</p>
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
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-salis-blue">
                    <Icon name="CheckCircle" size={12} />
                    {t('Active')}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-muted">{t('Ended')}</span>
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
                  className="rounded-md p-1.5 text-muted hover:text-heading"
                >
                  <Icon name="Pencil" size={14} />
                </button>
                <button
                  type="button"
                  aria-label={t('Remove role')}
                  onClick={() => void handleRemoveParty(partyRow)}
                  className="rounded-md p-1.5 text-muted hover:text-salis-orange"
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
          <Button variant="subtle" onClick={() => setPartyModal({})}>
            <Icon name="UserPlus" size={14} />
            {t('Add role')}
          </Button>
        </div>
      ) : null}
    </div>
  )

  const detailSections: DetailSection[] = [
    {
      id: 'party-roles',
      title: 'Party roles',
      icon: 'Users',
      span: 'half',
      children: partyRolesPanel,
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
  ]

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
        ]}
      />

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
