// Design: project/workshop-flow/VehicleProfile.dc.html
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading, Skeleton } from '@/components/ui/States'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
import { isLive, type DeclinedJobRow } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { dateLocale, formatDate, DATE_TIME } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fetchWorkLines } from '@/screens/workshop/api'
import { ROLE_LABELS } from './vehicle-party-roles'

/** The panels of the vehicle profile (`VehicleProfile{,.Mobile}.dc.html`),
 *  kept beside `VehicleDetail.tsx` so the screen file holds the state and the
 *  two compositions and stays under the source-size ratchet. Each panel reads
 *  only what it is handed; the joins are made once, in the screen. */

type Vehicle = RowOf<'vehicles'>
type Job = RowOf<'jobs'>
type Reading = RowOf<'odometerReadings'>
type VehicleParty = RowOf<'vehicleParties'>

/** The label parts `GET /vehicles` presents beside `make` (migration 0052).
 *  Null on a vehicle registered with a label only, and absent from the demo
 *  fixture, which is why each one is optional here. */
export type VehicleWithParts = Vehicle & {
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
}

/** `GET /jobs` presents the check-in odometer as `odometerKm`; the fixture
 *  row has none. */
export type JobWithKm = Job & { odometerKm?: number | null }

/** Where a reading was taken — the server's three capture points, spelled the
 *  way the shop spells them. */
const READING_SOURCE: Record<Reading['source'], string> = {
  checkin: 'Check-in',
  walkaround: 'Walkaround',
  delivery: 'Delivery',
}

/** A white panel with the board's 15px heading. */
export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title: string
  aside?: ReactNode
  className?: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <Card className={cn('flex min-w-0 flex-col px-5 py-3.5', className)}>
      <span className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-[15px] font-bold text-heading">{t(title)}</h2>
        {aside}
      </span>
      {children}
    </Card>
  )
}

/** A whole number of kilometres, grouped the way the reader's language groups
 *  it, with the unit translated. Always left-to-right. */
export function Km({ km }: { km: number }) {
  const { t, language } = usePreferences()
  return (
    <span dir="ltr" className="font-mono">
      {`${new Intl.NumberFormat(dateLocale(language)).format(km)} ${t('km')}`}
    </span>
  )
}

// ── Deferred work ───────────────────────────────────────────────────────────

/** A declined line is still deferred work while its follow-up is open. The
 *  four closing states — approved later, declined for good, expired — are
 *  history, not a recommendation. */
export const DEFERRED_OPEN: ReadonlySet<DeclinedJobRow['status']> = new Set([
  'declined',
  'follow_up_scheduled',
  'contacted',
  'reconsidering',
])

/** The orange card the board puts at the top of the main column: work the
 *  customer declined on an estimate for this car, recorded by the decline
 *  route, with the follow-up date the advisor set where there is one and,
 *  under each, the reminder the screen passes in. */
export function DeferredWork({
  rows,
  reminder,
}: {
  rows: readonly DeclinedJobRow[]
  reminder?: (row: DeclinedJobRow) => ReactNode
}) {
  const { t, language } = usePreferences()
  if (rows.length === 0) return null
  return (
    <Card tint="orange" className="flex flex-col gap-2 px-4 py-3.5">
      <h2 className="m-0 flex items-center gap-2 text-sm font-bold text-orange-ink">
        <Icon name="AlertTriangle" size={16} />
        {t('Deferred work')}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((row) => (
          <li key={row._id ?? `${row.estimateId}-${row.description}`} className="flex flex-col gap-0.5">
            <span className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-heading">
              <span className="min-w-0">{row.description}</span>
              {row.valueHalalas === null ? null : <Money halalas={row.valueHalalas} className="font-semibold" />}
            </span>
            <span className="text-xs text-orange-ink">
              {row.declinedAt ? `${t('Declined')} ${formatDate(row.declinedAt, language)}` : t('Declined')}
              {row.followUpDate ? ` · ${t('Follow-up')} ${formatDate(row.followUpDate, language)}` : ''}
            </span>
            {reminder?.(row)}
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ── Service history ─────────────────────────────────────────────────────────

/** One job card's approved work, read when the row is opened. Live only: the
 *  fixture build serves no work lines, so there the row offers the job card
 *  itself and nothing pretends to list its contents. */
function WorkLines({ code }: { code: string }) {
  const { t, language } = usePreferences()
  const lines = useQuery({
    queryKey: ['vehicle-profile', 'work-lines', code],
    queryFn: () => fetchWorkLines(code),
    enabled: isLive,
  })
  if (!isLive) return null
  if (lines.isLoading) return <Skeleton className="h-4 w-48" />
  if (lines.isError) return <p className="m-0">{t('The work lines could not be read.')}</p>
  const rows = lines.data?.rows ?? []
  if (rows.length === 0) return <p className="m-0">{t('No approved work on this card yet.')}</p>
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {rows.map((line) => (
        <li key={line.lineId}>
          {`• ${language === 'ar' && line.descriptionAr ? line.descriptionAr : line.description}`}
          {line.qty !== 1 ? <span dir="ltr" className="font-mono">{` × ${line.qty}`}</span> : null}
        </li>
      ))}
    </ul>
  )
}

/** The board's service-history list: one row per job card raised for this
 *  car, newest first, each opening to its approved work and a link to the
 *  card. The amount is what was invoiced against the card — a card not yet
 *  invoiced shows none rather than an estimate dressed as a bill. */
export function ServiceHistory({
  jobs,
  billed,
  loading,
  error,
  onRetry,
}: {
  jobs: readonly JobWithKm[]
  /** Issued invoice totals in halalas, keyed by the job card's own id. */
  billed: ReadonlyMap<string, number>
  loading: boolean
  /** A failed read is not an empty history. */
  error: Error | null
  onRetry: () => void
}) {
  const { t, language } = usePreferences()
  const [open, setOpen] = useState('')
  return (
    <Panel
      title="Service history"
      aside={
        <span dir="ltr" className="text-xs text-muted">
          {loading || error ? null : jobs.length}
        </span>
      }
    >
      {loading ? (
        <Loading label={t('Loading...')} />
      ) : error ? (
        <ErrorState title="The service history could not be loaded" description={error.message} onRetry={onRetry} />
      ) : jobs.length === 0 ? (
        <EmptyState icon="Wrench" title="No job cards yet" description="A job card is raised at check-in." />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {jobs.map((job) => {
            const expanded = open === job.id
            const amount = job._id ? billed.get(job._id) : undefined
            return (
              <li key={job.id} className="border-t border-border">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? '' : job.id)}
                  className="flex min-h-16 w-full cursor-pointer items-center gap-3 border-none bg-transparent px-0 py-2 text-start font-[inherit] text-body"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-heading">{t(job.svc.replace(/_/g, ' '))}</span>
                    <span className="flex flex-wrap items-center gap-x-1 text-xs text-muted">
                      <MonoId id={job.id} />
                      {job._createdAt ? <span>{` · ${formatDate(job._createdAt, language)}`}</span> : null}
                      {job.odometerKm != null ? (
                        <>
                          <span aria-hidden>·</span>
                          <Km km={job.odometerKm} />
                        </>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    {amount != null ? <Money halalas={amount} className="font-semibold text-heading" /> : null}
                    <StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip>
                  </span>
                  <Icon name={expanded ? 'ChevronUp' : 'ChevronDown'} size={14} className="text-muted" />
                </button>
                {expanded ? (
                  <div className="flex flex-col gap-1 pb-3 text-[13px] text-muted">
                    <WorkLines code={job.id} />
                    <Link
                      to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
                      className="inline-flex min-h-11 items-center self-start font-semibold text-link no-underline hover:text-salis-blue"
                    >
                      {t('Open job card')}
                    </Link>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

// ── Specs ───────────────────────────────────────────────────────────────────

/** The board's specs grid, from what the vehicle record holds: the label's
 *  parts, the odometer and what staff recorded on the vehicle form. A cell
 *  nobody filled in is not drawn. The board's "decoded from VIN" caption is not
 *  used: people typed these, and the VIN decoder names none of them. */
export function SpecGrid({ vehicle }: { vehicle: VehicleWithParts }) {
  const { t } = usePreferences()
  const cells: { label: string; value: ReactNode; code?: boolean }[] = [
    ...(vehicle.vehicleBrand ? [{ label: 'Brand', value: vehicle.vehicleBrand }] : []),
    ...(vehicle.vehicleSeries ? [{ label: 'Model', value: vehicle.vehicleSeries }] : []),
    ...(vehicle.vehicleModel ? [{ label: 'Trim', value: vehicle.vehicleModel }] : []),
    ...(vehicle.vehicleYear ? [{ label: 'Year', value: String(vehicle.vehicleYear), code: true }] : []),
    ...(vehicle.engine ? [{ label: 'Engine', value: <bdi>{vehicle.engine}</bdi> }] : []),
    ...(vehicle.gearbox ? [{ label: 'Gearbox', value: <bdi>{vehicle.gearbox}</bdi> }] : []),
    ...(vehicle.colour ? [{ label: 'Colour', value: <bdi>{vehicle.colour}</bdi> }] : []),
    ...(vehicle.fuel ? [{ label: 'Fuel', value: <bdi>{vehicle.fuel}</bdi> }] : []),
    ...(vehicle.engineOil ? [{ label: 'Engine oil', value: vehicle.engineOil, code: true }] : []),
    ...(vehicle.tyreSize ? [{ label: 'Tyre size', value: vehicle.tyreSize, code: true }] : []),
    ...(vehicle.mileage ? [{ label: 'Odometer', value: vehicle.mileage, code: true }] : []),
  ]
  if (cells.length === 0) return null
  return (
    <Panel title="Specs">
      <dl className="m-0 grid grid-cols-2 gap-x-4">
        {cells.map((cell) => (
          <div key={cell.label} className="flex flex-col gap-0.5 border-t border-border py-2.5">
            <dt className="text-xs text-muted">{t(cell.label)}</dt>
            <dd
              dir={cell.code ? 'ltr' : undefined}
              className={cn('m-0 text-sm font-semibold text-heading', cell.code && 'text-start font-mono rtl:text-end')}
            >
              {cell.value}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

// ── Odometer ────────────────────────────────────────────────────────────────

/** The readings the workshop has actually taken on this car (CC-04), newest
 *  first as the server sorts them. A reading a supervisor overrode below an
 *  earlier one says so, in the attention tone, with the reason they gave. */
export function OdometerReadings({ readings, loading }: { readings: readonly Reading[]; loading: boolean }) {
  const { t, language } = usePreferences()
  return (
    <Panel title="Odometer History">
      {loading ? (
        <Loading label={t('Loading...')} />
      ) : readings.length === 0 ? (
        <EmptyState
          icon="Gauge"
          title="No odometer readings yet"
          description="A reading is recorded at check-in, at a walkaround and at delivery."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {readings.map((reading) => (
            <li
              key={reading._id ?? `${reading.source}-${reading.recordedAt ?? ''}`}
              className="flex flex-col gap-1 border-t border-border py-2 text-[13px]"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted">
                  {`${t(READING_SOURCE[reading.source])} · ${formatDate(
                    reading.recordedAt ?? reading._createdAt ?? '',
                    language,
                    DATE_TIME,
                  )}`}
                </span>
                <span className="font-semibold text-heading">
                  <Km km={reading.km} />
                </span>
              </span>
              {reading.flagged ? (
                <span className="flex flex-wrap items-center gap-2">
                  <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
                    {t('Rollback override')}
                  </StatusChip>
                  {reading.overrideReason ? (
                    <span className="min-w-0 text-xs text-muted">{reading.overrideReason}</span>
                  ) : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

// ── Party roles (kept; the boards do not draw them) ─────────────────────────

/** The role's date window, shown left-to-right whichever way the UI reads. */
function partyDates(partyRow: VehicleParty): string {
  if (partyRow.startDate && partyRow.endDate) return `${partyRow.startDate} – ${partyRow.endDate}`
  return partyRow.startDate ?? partyRow.endDate ?? ''
}

/** Owner, operator, driver, payer and the rest (V5-05), each independent of
 *  the others. Kept from the screen before the port: the boards do not draw
 *  it, and it is the record of who answers for the car. */
export function PartyRoles({
  parties,
  loading,
  canEdit,
  onAdd,
  onEdit,
  onRemove,
}: {
  parties: readonly VehicleParty[]
  loading: boolean
  canEdit: boolean
  onAdd: () => void
  onEdit: (party: VehicleParty) => void
  onRemove: (party: VehicleParty) => void
}) {
  const { t } = usePreferences()
  return (
    <Panel title="Party roles">
      <div className="flex flex-col gap-2">
        {loading ? (
          <Loading label={t('Loading...')} />
        ) : parties.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('No party roles recorded yet.')}</p>
        ) : (
          parties.map((partyRow) => (
            <div key={partyRow._id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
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
              {canEdit ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={t('Edit role')}
                    onClick={() => onEdit(partyRow)}
                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted hover:text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                  >
                    <Icon name="Pencil" size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={t('Remove role')}
                    onClick={() => onRemove(partyRow)}
                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted hover:text-orange-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                  >
                    <Icon name="Trash2" size={14} />
                  </button>
                </div>
              ) : null}
            </div>
          ))
        )}
        {canEdit ? (
          <div>
            <Button variant="secondary" onClick={onAdd}>
              <Icon name="UserPlus" size={14} />
              <Bilingual inline en="Add role" />
            </Button>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}
