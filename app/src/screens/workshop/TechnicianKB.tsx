// Design: project/workshop-flow/RepairGuide.dc.html
import { useMemo, useState } from 'react'
import { BoardPage, type BoardCrumb } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, useWholeCollection, type RowOf } from '@/data/useCollection'

type Procedure = RowOf<'kbProcedures'> & { _id?: string }

const CATEGORY_ICON: Record<string, string> = {
  Brakes: 'Disc3',
  Engine: 'Cog',
  HVAC: 'Wind',
  Electrical: 'Zap',
  Drivetrain: 'Settings2',
  'EV / Hybrid': 'BatteryCharging',
}

/** `kb_procedures.steps` and `.mins` are nullable columns the server presents
 *  as 0 when unset, and a row still in flight may not carry them at all. A
 *  guide has no zero-step or zero-minute reading, so either case is shown as
 *  not recorded rather than as a figure. */
function recorded(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** «دليل الإصلاح · Repair guide» — the technician knowledge base, drawn to
 *  `RepairGuide{,.Mobile}.dc.html`: the chosen guide on the left, its values and
 *  the library on the right.
 *
 *  Real, from `kbProcedures`: the library, search, category, torque spec,
 *  standard time, code, vehicle and the service-bulletin flag.
 *
 *  NOT modelled, and said so rather than drawn: the board's step checklist
 *  (with a per-step done state and progress bar) and its warning note. The
 *  table holds only a step COUNT — no step text, no completion state — so the
 *  step count is shown as a number and the checklist is a localized
 *  not-available panel. No step is ever invented. The board's «in use by
 *  Saeed now on JC-…» line, its tools list and its per-bolt torque rows are
 *  absent for the same reason: the row carries one free-text torque value. */
export function TechnicianKB() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { canScreen } = useSession()
  /* The whole library, not page one. `useCollection` reads the API's default
   * page of 25 rows, and a procedure past row 25 was in the file but not on
   * the screen — a technician searching for a guide by its title was told
   * "nothing matches" for a guide that existed. `useWholeCollection` reads the
   * pages until one comes back short, so the search runs over every guide the
   * workshop has, in both languages (the Arabic title is a column the server's
   * `q` filter does not search, so the filter stays in the browser). */
  const procedures = useWholeCollection('kbProcedures')
  /* The library's own count is the server's total for a one-row page: it stays
   * right even past the whole-list read's page cap, and says nothing the
   * server did not say. */
  const counted = usePagedCollection('kbProcedures', { pageSize: 1 })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [openKey, setOpenKey] = useState<string | null>(null)

  const rows = (procedures.data ?? []) as readonly Procedure[]
  const keyOf = (p: Procedure) => p._id ?? p.id
  const open = rows.find((p) => keyOf(p) === openKey) ?? null

  const categories = useMemo(() => ['All', ...new Set(rows.map((p) => p.cat).filter(Boolean))], [rows])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((p) => {
      if (category !== 'All' && p.cat !== category) return false
      if (!needle) return true
      return [p.title, p.ar, p.id, p.make, p.cat]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle))
    })
  }, [rows, query, category])

  const titleOf = (p: Procedure) => (rtl ? p.ar || p.title : p.title)

  const library = (
    <Card className={'flex flex-col gap-3 ' + (isMobile ? 'p-4' : 'p-5')}>
      <h2 className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-base font-bold text-heading">
        {t('Library')}
        <span className="text-xs font-normal text-muted">{`${counted.data?.page.total ?? rows.length} ${t('Procedures')}`}</span>
      </h2>
      <label className="block">
        <span className="sr-only">{t('Search by procedure, code, or vehicle...')}</span>
        <Input
          icon={<Icon name="Search" size={17} />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search by procedure, code, or vehicle...')}
          inputSize={isMobile ? 'lg' : 'md'}
        />
      </label>
      <ChipGroup label={t('Category')}>
        {categories.map((cat) => (
          <Chip key={cat} label={t(cat)} selected={category === cat} onToggle={() => setCategory(cat)} />
        ))}
      </ChipGroup>
      {procedures.isError ? (
        <ErrorState
          title={t("Couldn't load this")}
          description={procedures.error?.message}
          onRetry={() => void procedures.refetch()}
        />
      ) : procedures.isLoading ? (
        <Loading label="Loading procedures..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="SearchX"
          title={t('Nothing matches')}
          description={t('Try a shorter term, a different category, or search by vehicle.')}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setCategory('All')
              }}
            >
              {t('Clear filters')}
            </Button>
          }
        />
      ) : (
        <div role="radiogroup" aria-label={t('Repair guides')} className="flex flex-col gap-1.5">
          {filtered.map((p) => {
            const selected = keyOf(p) === openKey
            return (
              <button
                key={keyOf(p)}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setOpenKey(keyOf(p))}
                className={
                  'flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-start focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ' +
                  (selected ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading')
                }
              >
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-chip text-blue-ink">
                  <Icon name={CATEGORY_ICON[p.cat] ?? 'Wrench'} size={17} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold leading-5">{titleOf(p)}</span>
                  <span className="truncate text-xs text-muted">{t(p.make)}</span>
                </span>
                {p.tsb ? <StatusChip tone="attention">{t('TSB')}</StatusChip> : null}
              </button>
            )
          })}
        </div>
      )}
    </Card>
  )

  const specRow = (label: string, value: string) => (
    <div className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-sm first:border-t-0">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 font-mono font-semibold text-heading" dir="ltr">
        {value}
      </dd>
    </div>
  )

  const detail = open ? (
    <section aria-label={t('Repair guide')} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-display text-2xl font-bold leading-8 text-heading">{titleOf(open)}</h2>
        <span className="text-[15px] text-muted">
          {t(open.make)} · {t(open.cat)} · <span dir="ltr" className="font-mono">{open.id}</span>
        </span>
      </div>
      {open.tsb ? (
        <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
          {t('Service bulletin')}
        </StatusChip>
      ) : null}
      <Card className="flex flex-col gap-1 p-5">
        <h3 className="m-0 text-base font-bold text-heading">{t('Values and tools')}</h3>
        <dl className="m-0">
          {specRow(t('Torque specification'), (rtl ? open.ar_torque || open.torque : open.torque) || '—')}
          {specRow(t('Standard time'), recorded(open.mins) ? `${open.mins} ${t('min')}` : '—')}
          {specRow(t('Steps'), recorded(open.steps) ? String(open.steps) : '—')}
          {specRow(t('Views'), (open.views ?? 0).toLocaleString('en-US'))}
        </dl>
      </Card>
      <NotAvailable
        title="Step checklist"
        reason="This guide has a step count only. Its step text, warnings and per-step progress are not recorded in the system, so none are shown."
      />
    </section>
  ) : (
    <Card className="p-6">
      <EmptyState
        icon="BookOpen"
        title={t('Choose a guide')}
        description={t('Pick a procedure from the library to see its values.')}
      />
    </Card>
  )

  /* The board's crumb is «Inspection templates», the screen it is reached
   * from; a role that cannot open that screen gets the dashboard instead of a
   * link it would be refused. */
  const crumbs: BoardCrumb[] = canScreen('Vehicle-Checklist')
    ? [{ label: 'Inspection templates', to: '/vehicle-checklist' }]
    : [{ label: 'Dashboard', to: '/dashboard' }]

  return (
    <BoardPage
      crumbs={crumbs}
      title="Repair guide"
      subtitle={
        <>
          {rtl ? <span lang="en">Repair guide · </span> : null}
          {t('Procedures, torque specs and service bulletins')}
        </>
      }
      backTo={crumbs[0].to}
      ownsChrome={false}
    >
      {isMobile ? (
        /* A phone is the library OR one guide, never both: side by side they
         * stack, and the wide layout's first panel is the guide — which, with
         * nothing chosen yet, is an empty panel a technician has to scroll
         * past to reach the list. So the list is the screen until a guide is
         * picked, and the guide then replaces it with a way back. */
        <div className="flex flex-col gap-4">
          {open ? (
            <>
              <Button variant="outline" size="lg" onClick={() => setOpenKey(null)}>
                <Icon name="ArrowLeft" size={16} className="rtl:rotate-180" />
                {t('Back to the library')}
              </Button>
              {detail}
            </>
          ) : (
            library
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{detail}</div>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{library}</div>
        </div>
      )}
    </BoardPage>
  )
}
