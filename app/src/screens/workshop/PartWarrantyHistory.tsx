import { Link } from 'react-router'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { PartWarrantyRow } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PhotoGrid } from '../workshop-ops/PhotoGrid'
import { PartWarrantyCoverBadge, PartWarrantyExpiry } from './PartWarrantyCover'

/** The part warranties in a vehicle's history (GL-07): what was fitted, on
 *  which job card, and until when it is covered. Served by
 *  `GET /part-warranties` (soonest expiry first); the photos are the job
 *  card's own `workshop_photos`, read per part line. */

const jobLink = (row: PartWarrantyRow) => `/job-card-detail?id=${encodeURIComponent(row.jobCardId)}`

function PartPhotos({ id }: { id: string }) {
  const { t } = usePreferences()
  const photos = useCollection('workshopPhotos', { filter: { partWarrantyId: id } })
  if (photos.isError) return <ErrorState description={photos.error?.message} onRetry={() => void photos.refetch()} />
  const rows = photos.data ?? []
  if (rows.length === 0) return null
  return (
    <PhotoGrid
      photos={rows}
      footer={(photo) => (
        <span className="text-[11px] text-muted">
          {t(photo.purpose === 'part_new' ? 'New part, before fitting' : 'Old part removed')}
        </span>
      )}
    />
  )
}

/** One vehicle's replaced parts, with their photos — for the vehicle record. */
export function VehiclePartWarranties({ vehicleId }: { vehicleId: string }) {
  const { t } = usePreferences()
  const warranties = useCollection('partWarranties', { filter: { vehicleId }, pageSize: MAX_PAGE_SIZE })

  if (warranties.isLoading) return <Loading inline label="Loading part warranties..." />
  if (warranties.isError) {
    return <ErrorState description={warranties.error?.message} onRetry={() => void warranties.refetch()} />
  }
  const rows = warranties.data ?? []
  if (rows.length === 0) {
    return (
      <EmptyState
        icon="ShieldCheck"
        title={t('No part warranties yet')}
        description={t('A part fitted on a job card appears here with its warranty expiry.')}
      />
    )
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((row) => (
        <li key={row._id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[13px] font-semibold text-heading">{row.partName}</p>
              <p className="m-0 mt-px text-[11px] text-muted">
                <span className="font-mono" dir="ltr">
                  {row.partNumber}
                </span>
                {' · '}
                <Link to={jobLink(row)} dir="ltr">
                  {row.jobCardCode}
                </Link>
              </p>
            </div>
            <PartWarrantyCoverBadge start={row.warrantyStart} end={row.warrantyEnd} />
          </div>
          <PartWarrantyExpiry row={row} />
          {row._id ? <PartPhotos id={row._id} /> : null}
        </li>
      ))}
    </ul>
  )
}

/** Every vehicle's part warranties, soonest expiry first — for the
 *  fleet-wide Vehicle History screen. */
export function PartWarrantyTimeline() {
  const { t, language } = usePreferences()
  const warranties = useCollection('partWarranties', { pageSize: MAX_PAGE_SIZE })

  if (warranties.isError) {
    return (
      <ErrorState
        title={t('The part warranties could not be loaded')}
        description={warranties.error?.message}
        onRetry={() => void warranties.refetch()}
      />
    )
  }
  if (warranties.isLoading) return <Loading label="Loading part warranties..." />

  const columns: Column<PartWarrantyRow>[] = [
    { header: 'Vehicle', cell: (r) => r.vehicleLabel },
    {
      header: 'Part',
      cell: (r) => (
        <span>
          {r.partName}{' '}
          <span className="font-mono text-[11px] text-muted" dir="ltr">
            {r.partNumber}
          </span>
        </span>
      ),
    },
    {
      header: 'Job Card',
      cell: (r) => (
        <Link to={jobLink(r)} dir="ltr">
          {r.jobCardCode}
        </Link>
      ),
      code: true,
    },
    { header: 'Warranty end', cell: (r) => <span dir="ltr">{formatDate(r.warrantyEnd, language)}</span> },
    {
      header: 'Labour warranty end',
      cell: (r) => (r.labourWarrantyEnd ? <span dir="ltr">{formatDate(r.labourWarrantyEnd, language)}</span> : '—'),
    },
    { header: 'Cover', cell: (r) => <PartWarrantyCoverBadge start={r.warrantyStart} end={r.warrantyEnd} /> },
  ]

  return (
    <DataTable
      caption="Part warranties"
      columns={columns}
      rows={warranties.data ?? []}
      rowKey={(r) => r._id ?? `${r.jobCardId}-${r.partNumber}`}
      empty={
        <EmptyState
          icon="ShieldCheck"
          title={t('No part warranties yet')}
          description={t('A part fitted on a job card appears here with its warranty expiry.')}
        />
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.partName} trailing={<PartWarrantyCoverBadge start={r.warrantyStart} end={r.warrantyEnd} />} />
          <MobileCardRow label={t('Vehicle')}>{r.vehicleLabel}</MobileCardRow>
          <MobileCardRow label={t('Warranty end')}>
            <span dir="ltr">{formatDate(r.warrantyEnd, language)}</span>
          </MobileCardRow>
        </>
      )}
    />
  )
}
