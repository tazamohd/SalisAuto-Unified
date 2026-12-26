/** Layout pieces shared by the nine pack-AC screens (BLK-013 wave 2), so each
 *  screen states what is real and what is absent the same way. */
import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { isLive, repository, RepositoryError, type Paged } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { JobRow } from '@/screens/workshop/stages'

export interface OpsKpi {
  label: string
  value: string
  icon: string
  /** Orange draws attention (overdue, below limit); blue is everything else. */
  attention?: boolean
}

/** The page frame: desktop header or mobile header, with the primary action
 *  beside it. `title`/`subtitle` arrive already translated. */
export function OpsPage({
  icon,
  title,
  subtitle,
  action,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  action?: ReactNode
  children: ReactNode
}) {
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon={icon} title={title} subtitle={subtitle} actions={action} />
        {children}
      </div>
    )
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon={icon} title={title} subtitle={subtitle} />
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      {children}
    </div>
  )
}

export function KpiGrid({ kpis }: { kpis: readonly OpsKpi[] }) {
  if (kpis.length === 0) return null
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard
          key={k.label}
          label={k.label}
          value={k.value}
          icon={k.icon}
          bg={k.attention ? 'var(--tint-orange)' : 'var(--tint-blue)'}
          fg={k.attention ? 'var(--salis-orange)' : 'var(--salis-blue)'}
        />
      ))}
    </div>
  )
}

/** Why the tiles are absent on a build with no API, rather than figures
 *  counted in the browser from one page of rows.
 *
 *  `endpoint` names the server aggregate the tiles come from. It is kept on
 *  the element (`data-endpoint`) for whoever inspects the page, and is never
 *  printed: an API path means nothing to the person reading the note. */
export function ServerTotalsNote({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <div
      data-endpoint={endpoint}
      className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t('These figures count every record, so they need the live server, which this build is not connected to.')}
        </p>
      </div>
    </div>
  )
}

/** A figure the platform does not measure, named as absent. */
export function AbsentNote({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-2 text-[12.5px] text-muted">
      <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>{children}</span>
    </p>
  )
}

/** A labelled form control. `label` arrives already translated. */
export function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
      <span>{label}</span>
      {children}
    </label>
  )
}

/** A section card with a title row. `title` arrives already translated. */
export function Section({ title, children, trailing }: { title: string; children: ReactNode; trailing?: ReactNode }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-2 border-0 border-b border-solid border-border px-4 py-3">
        <p className="m-0 text-[13px] font-semibold text-heading">{title}</p>
        {trailing}
      </div>
      <div className="p-4">{children}</div>
    </Card>
  )
}

/** Runs a write, reports a refusal in the reader's language (`refusalText`:
 *  the server's reason when it sent both languages, a translated sentence for
 *  its code otherwise), and refreshes the pack's summaries and the named
 *  collections on success. A build with no API (`liveOnly`) is told so plainly. */
export function useOpsAction(collections: readonly string[] = []) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)

  async function run<T>(fn: () => Promise<T>, done: string): Promise<T | null> {
    setBusy(true)
    try {
      const result = await fn()
      toast.show({ title: t(done) })
      void client.invalidateQueries({ queryKey: ['workshop-ops'] })
      for (const key of collections) void client.invalidateQueries({ queryKey: [key] })
      return result
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description:
          cause instanceof RepositoryError && cause.code === 'unsupported'
            ? t('Needs the live server')
            : refusalText(cause, t, rtl),
        error: true,
      })
      return null
    } finally {
      setBusy(false)
    }
  }

  return { run, busy }
}

/** `"2026-09-26T10:00:00Z"` → a short local date and time, or a dash. */
export function when(value: string | null | undefined, language: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** A vehicle from the real `vehicles` collection, by id. */
export function VehicleSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = usePreferences()
  const vehicles = useCollection('vehicles')
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('Vehicle')}>
      <option value="">{t('Choose a vehicle')}</option>
      {(vehicles.data ?? []).map((vehicle) =>
        vehicle._id ? (
          <option key={vehicle._id} value={vehicle._id}>
            {`${vehicle.plate} · ${vehicle.make}`}
          </option>
        ) : null,
      )}
    </Select>
  )
}

const FLOOR_STAGES = new Set(['checkin', 'inspection', 'estimate', 'repair', 'qc'])

/** Every job card still on the workshop floor, not the first page of the job
 *  list (API-003). The list endpoint pages at 25 when asked for no page size,
 *  so a busy workshop's older floor jobs were never offered. Against the
 *  server this asks for each floor stage and reads every page of it; the
 *  fixture repository holds the whole set and its rows carry no stage, so
 *  there the whole list is filtered here, a missing stage reading as check-in
 *  as it always has. The key sits under `jobs`, so a job write refreshes it. */
function useFloorJobs(enabled: boolean) {
  return useQuery<readonly JobRow[], RepositoryError>({
    queryKey: ['jobs', 'floor-select', isLive] as const,
    enabled,
    queryFn: async () => {
      const read = async (filter?: Record<string, string>) => {
        const rows: JobRow[] = []
        // Bounded as `useWholeCollection` is: 50 pages of 200 per stage.
        for (let page = 1; page <= 50; page += 1) {
          const next = (await repository.jobs.list({ pageSize: MAX_PAGE_SIZE, page, ...(filter ? { filter } : {}) })) as Paged<JobRow>
          rows.push(...next.rows)
          if (next.rows.length < MAX_PAGE_SIZE || page >= next.page.totalPages) break
        }
        return rows
      }
      if (!isLive) return (await read()).filter((job) => FLOOR_STAGES.has(job.stage ?? 'checkin'))
      const byStage = await Promise.all([...FLOOR_STAGES].map((stage) => read({ stage })))
      return byStage.flat()
    },
  })
}

/** A job card from the real `jobs` collection, by id — optionally only the
 *  ones still on the workshop floor, all of them. */
export function JobSelect({
  value,
  onChange,
  onFloorOnly,
}: {
  value: string
  onChange: (id: string) => void
  onFloorOnly?: boolean
}) {
  const { t } = usePreferences()
  const jobs = useCollection('jobs', undefined, { enabled: !onFloorOnly })
  const floorJobs = useFloorJobs(onFloorOnly === true)
  const rows = onFloorOnly ? floorJobs.data ?? [] : ((jobs.data ?? []) as readonly JobRow[])
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('Job Card')}>
      <option value="">{t('Choose a job card')}</option>
      {rows.map((job) => (
        <option key={job._id ?? job.id} value={job._id ?? job.id}>
          {`${job.id} · ${job.veh}`}
        </option>
      ))}
    </Select>
  )
}
