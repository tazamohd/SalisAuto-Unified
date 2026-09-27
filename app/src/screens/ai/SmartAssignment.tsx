import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  orgDecisionsApi,
  predictiveApi,
  type AssignmentQueue,
  type PredictiveSetting,
  type RankedTechnicianRow,
} from '@/data/repository'
import { RepositoryError, useUpdate } from '@/data/useCollection'
import { asPatch } from '@/screens/registry/writes'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { DecisionNote, Pill } from '@/screens/compliance/shared'
import { MethodNote, Num, PredictivePage, SERVICE_LABELS } from './predictive-kit'

/** Smart Assignment (BLK-013 wave 2, pack AJ; feature-map 017). Rendered the
 *  kit's all-zero tiles ("Jobs Assigned Automatically", "Avg Match Score").
 *
 *  Nothing is assigned automatically. `GET /predictive/assignment` lists the
 *  open job cards, unassigned first; choosing one asks
 *  `GET /predictive/assignment/:jobId` for a ranked list of technicians with
 *  the reasons on each row — whether their recorded specialty qualifies for
 *  the job's service (only once the organization has said which do, D-208),
 *  how many open jobs they carry, how many jobs of that service they have
 *  completed. Accepting a recommendation is a person pressing Assign, which is
 *  the ordinary job-card update (`PATCH /jobs/:id`, `jobcards:e`). There is no
 *  "match score": the ranking is a stated sort, not a number. */
type QueueJob = AssignmentQueue['jobs'][number]

const PRIORITY_TONE: Record<string, 'orange' | 'bright' | 'blue' | 'neutral'> = {
  urgent: 'orange',
  high: 'orange',
  medium: 'blue',
  low: 'neutral',
}
const PRIORITY_LABEL: Record<string, string> = { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' }

export function SmartAssignment() {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const [selected, setSelected] = useState<string | null>(null)
  const queue = useQuery({
    queryKey: ['predictive', 'assignment'],
    queryFn: () => predictiveApi!.assignmentQueue(),
    enabled: predictiveApi !== null,
  })
  const ranking = useQuery({
    queryKey: ['predictive', 'assignment', selected],
    queryFn: () => predictiveApi!.assignmentRanking(selected as string),
    enabled: predictiveApi !== null && selected !== null && queue.data?.techniciansIncluded === true,
  })
  const update = useUpdate('jobs')

  const page = (children: ReactNode) => (
    <PredictivePage icon="Users" title="Smart Assignment" subtitle="Ranked technicians for each open job, with the reasons">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return page(<LiveOnlyNotice endpoint="predictive/assignment" />)
  if (queue.isError) return page(<ErrorState description={queue.error?.message} onRetry={() => void queue.refetch()} />)

  const assign = async (tech: RankedTechnicianRow) => {
    const job = ranking.data?.job
    if (!job) return
    try {
      await update.mutateAsync({ id: job._id, patch: asPatch({ assignedTechId: tech.id }), options: { version: job.version } })
      await client.invalidateQueries({ queryKey: ['predictive', 'assignment'] })
      toast.show({ title: t('Technician assigned'), description: `${job.code} · ${tech.name}` })
    } catch (cause) {
      toast.show({
        title: t('Could not assign the technician'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const data = queue.data
  const jobColumns: Column<QueueJob>[] = [
    { header: 'Job Card', cell: (j) => j.code, code: true },
    { header: 'Vehicle', cell: (j) => j.vehicleLabel },
    { header: 'Service', cell: (j) => t(SERVICE_LABELS[j.service] ?? j.service) },
    { header: 'Priority', cell: (j) => <Pill tone={PRIORITY_TONE[j.priority] ?? 'neutral'}>{t(PRIORITY_LABEL[j.priority] ?? j.priority)}</Pill> },
    {
      header: 'Technician',
      cell: (j) =>
        j.assignedTechId === null ? (
          <Pill tone="orange">{t('Unassigned')}</Pill>
        ) : (
          (j.assignedTechName ?? <span className="text-muted">—</span>)
        ),
    },
    {
      header: 'Recommend',
      cell: (j) =>
        data?.techniciansIncluded ? (
          <Button size="sm" variant={selected === j._id ? 'primary' : 'outline'} onClick={() => setSelected(j._id)} aria-label={`${t('Recommend a technician for')} ${j.code}`}>
            <Icon name="Sparkles" size={14} />
            {t('Recommend')}
          </Button>
        ) : null,
    },
  ]

  const rank = ranking.data
  const candidateColumns: Column<RankedTechnicianRow>[] = [
    { header: 'Rank', cell: (c) => <Num>{c.rank}</Num> },
    { header: 'Technician', cell: (c) => (c.current ? <span className="font-semibold">{c.name} · {t('assigned')}</span> : c.name) },
    { header: 'Specialty', cell: (c) => c.specialty ?? <span className="text-muted">—</span> },
    {
      header: 'Qualifies',
      cell: (c) =>
        c.skillMatch === null ? (
          <span className="text-muted">{t('Not used')}</span>
        ) : c.skillMatch ? (
          <Pill tone="blue">{t('Yes')}</Pill>
        ) : (
          <Pill tone="neutral">{t('No')}</Pill>
        ),
    },
    { header: 'Open jobs', cell: (c) => <Num>{c.openJobs}</Num> },
    { header: 'Same service completed', cell: (c) => <Num>{c.sameServiceCompleted}</Num> },
    { header: 'Appointments today', cell: (c) => <Num>{c.appointmentsToday ?? 0}</Num> },
    {
      header: 'Assign',
      cell: (c) =>
        rank?.mayAssign && !c.current ? (
          <Button size="sm" onClick={() => void assign(c)} disabled={update.isPending} aria-label={`${t('Assign')} ${c.name}`}>
            {t('Assign')}
          </Button>
        ) : null,
    },
  ]

  return page(
    <>
      <MethodNote>
        {t('Technicians are ranked by a stated sort, not a score: first whether their recorded specialty qualifies for the job’s service (only when the organization has configured which do), then fewest open jobs, then most completed jobs of the same service, then name. Nothing is assigned automatically; Assign is the ordinary job-card update.')}
      </MethodNote>

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <KpiCard label={t('Open jobs')} value={String(data.totals.open)} icon="ClipboardList" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Unassigned')} value={String(data.totals.unassigned)} icon="UserPlus" bg="var(--tint-orange)" fg="var(--salis-orange)" />
          <KpiCard
            label={t('Technicians')}
            value={data.techniciansIncluded ? String(data.technicians.length) : '—'}
            icon="Users"
            bg="var(--tint-neutral)"
            fg="var(--text-muted)"
          />
        </div>
      ) : null}

      {data && !data.techniciansIncluded ? (
        <p className="m-0 text-[12.5px] text-muted">{t('Technician recommendations need access to the technician roster.')}</p>
      ) : null}

      <DataTable
        caption="Open job cards"
        columns={jobColumns}
        rows={data?.jobs ?? []}
        loading={queue.isLoading}
        rowKey={(j) => j._id}
        empty={<EmptyState icon="ClipboardList" title={t('No open job cards')} />}
        mobileCard={(j) => (
          <>
            <MobileCardHeader title={j.code} trailing={j.assignedTechId === null ? <Pill tone="orange">{t('Unassigned')}</Pill> : null} />
            <MobileCardRow label={t('Vehicle')}>{j.vehicleLabel}</MobileCardRow>
            <MobileCardRow label={t('Service')}>{t(SERVICE_LABELS[j.service] ?? j.service)}</MobileCardRow>
            {data?.techniciansIncluded ? (
              <Button size="sm" variant="outline" onClick={() => setSelected(j._id)}>
                {t('Recommend')}
              </Button>
            ) : null}
          </>
        )}
      />
      {data?.truncated ? <p className="m-0 text-[12.5px] text-muted">{t('Only the first 200 open job cards are listed; the counts above are complete.')}</p> : null}

      {selected === null ? null : ranking.isError ? (
        <ErrorState description={ranking.error?.message} onRetry={() => void ranking.refetch()} />
      ) : !rank ? (
        <Loading />
      ) : (
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="m-0 text-[14px] font-semibold text-heading">
            {t('Recommended technicians for')} <span dir="ltr" className="font-mono">{rank.job.code}</span> ·{' '}
            {t(SERVICE_LABELS[rank.job.service] ?? rank.job.service)}
          </h2>
          {!rank.settings.specialties.configured ? (
            <DecisionNote decision={rank.settings.specialties.decision}>
              {t('Which specialties qualify for each service has not been decided, so the ranking uses workload and experience only.')}
            </DecisionNote>
          ) : !rank.skillMatchUsed ? (
            <p className="m-0 text-[12.5px] text-muted">{t('No specialty is configured for this service, so skill is not used for it.')}</p>
          ) : null}
          {can('settings', 'e') && orgDecisionsApi ? (
            <SpecialtiesEditor setting={rank.settings.specialties} recorded={data?.technicians.map((tech) => tech.specialty) ?? []} />
          ) : null}
          <DataTable
            caption="Ranked technicians"
            columns={candidateColumns}
            rows={rank.candidates}
            rowKey={(c) => c.id}
            empty={<EmptyState icon="Users" title={t('No technicians recorded')} />}
            mobileCard={(c) => (
              <>
                <MobileCardHeader title={`${c.rank}. ${c.name}`} />
                <MobileCardRow label={t('Open jobs')}>{c.openJobs}</MobileCardRow>
                <MobileCardRow label={t('Qualifies')}>{c.skillMatch === null ? t('Not used') : c.skillMatch ? t('Yes') : t('No')}</MobileCardRow>
                {rank.mayAssign && !c.current ? (
                  <Button size="sm" onClick={() => void assign(c)} disabled={update.isPending}>
                    {t('Assign')}
                  </Button>
                ) : null}
              </>
            )}
          />
        </Card>
      )}
    </>,
  )
}

/** D-208: which recorded specialties qualify for each job service, one
 *  comma-separated list per service. The recorded specialties are listed so
 *  the names typed match what technician records carry. */
function SpecialtiesEditor({ setting, recorded }: { setting: PredictiveSetting<Record<string, string[]>>; recorded: (string | null)[] }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.keys(SERVICE_LABELS).map((s) => [s, (setting.value?.[s] ?? []).join(', ')])),
  )
  const [saving, setSaving] = useState(false)
  const known = [...new Set(recorded.filter((s): s is string => Boolean(s)))].sort()

  const save = async () => {
    const value: Record<string, string[]> = {}
    for (const [service, text] of Object.entries(draft)) {
      const items = text.split(',').map((s) => s.trim()).filter(Boolean)
      if (items.length) value[service] = items
    }
    setSaving(true)
    try {
      await orgDecisionsApi!.set(setting.key, value)
      await client.invalidateQueries({ queryKey: ['org-decisions'] })
      await client.invalidateQueries({ queryKey: ['predictive'] })
      toast.show({ title: t('Setting saved'), description: t('Qualifying specialties') })
      setOpen(false)
    } catch (cause) {
      toast.show({
        title: t('Could not save the setting'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Icon name="SlidersHorizontal" size={14} />
          {t('Edit qualifying specialties')}
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <p className="m-0 text-[12.5px] text-muted">
        {t('Recorded specialties:')} {known.length ? known.join(', ') : t('none')}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(SERVICE_LABELS).map(([service, label]) => (
          <label key={service} className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t(label)}</span>
            <Input
              value={draft[service] ?? ''}
              onChange={(event) => setDraft((d) => ({ ...d, [service]: event.target.value }))}
              inputSize="sm"
              aria-label={`${t('Qualifying specialties')} · ${t(label)}`}
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void save()} disabled={saving}>
          {saving ? t('Saving...') : t('Save Setting')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  )
}
