// Design: project/workshop-flow/RepairGuide.dc.html
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import type { RepairGuide } from '@contract'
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
import { repairGuidesApi } from '@/data/repository'
import { usePagedCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { guideDraft, RepairGuideEditor, type GuideDraft } from './RepairGuideEditor'
import { RepairGuideSteps } from './RepairGuideSteps'
import { guideHref, guideQueryKey, GuideValuesCard, useBothWords, type GuideValues } from './repair-guide-parts'

type Procedure = RowOf<'kbProcedures'> & { _id?: string }

/** «دليل الإصلاح · Repair guide» — the technician knowledge base, drawn to
 *  `RepairGuide{,.Mobile}.dc.html`: the chosen guide's warning and steps on one
 *  side, its values and the library on the other.
 *
 *  The library is the `kbProcedures` collection; the chosen guide is read whole
 *  from `/repair-guides/:id`. Its steps are ticked on a job card, which
 *  `?guide=…&job=…` names, so a job card can link straight back to it. Managers
 *  and advisors write and change guides here.
 *
 *  Without an API there is only the library: the steps and ticks live on the
 *  server, and none is ever made up for the build that has none. */
export function TechnicianKB() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { can, canScreen } = useSession()
  const [params, setParams] = useSearchParams()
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
  /* The guide as it stood when "Edit guide" was pressed, so a background read
   * cannot slip a newer version under a half-written change. The draft is held
   * here because turning a tablet swaps the page's frame, and with it the form. */
  const [editing, setEditing] = useState<{ guide: RepairGuide | null; draft: GuideDraft } | null>(null)
  const edit = (guide: RepairGuide | null) => setEditing({ guide, draft: guideDraft(guide) })
  const openKey = params.get('guide')
  const jobRef = params.get('job')
  const go = (next: Record<string, string | null>) =>
    setParams(
      (current) => {
        const merged = new URLSearchParams(current)
        for (const [name, value] of Object.entries(next)) {
          if (value) merged.set(name, value)
          else merged.delete(name)
        }
        return merged
      },
      { replace: true },
    )
  const choose = (guide: string | null) => {
    setEditing(null)
    go({ guide })
  }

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

  const mayWrite = repairGuidesApi !== null && can('jobcards', 'c') && can('jobcards', 'e')
  /* One guide, whole. A link may name a guide the library has not loaded yet,
   * so the read does not wait for the list. */
  const whole = useQuery<RepairGuide>({
    queryKey: guideQueryKey(openKey ?? ''),
    queryFn: () => repairGuidesApi!.get(openKey!),
    enabled: repairGuidesApi !== null && openKey !== null,
  })
  const guide = whole.data

  const titleOf = (p: Procedure) => (rtl ? p.ar || p.title : p.title)

  const library = (
    <Card className={'flex flex-col gap-3 ' + (isMobile ? 'p-3.5' : 'px-5 py-4')}>
      <h2 className="m-0 flex flex-wrap items-baseline gap-1.5 text-base font-bold text-heading">
        {t('Library')}{' '}
        <span className="text-xs font-normal text-muted">{`· ${counted.data?.page.total ?? rows.length}`}</span>
      </h2>
      <label className="block">
        <span className="sr-only">{t('Search by procedure, code, or vehicle...')}</span>
        <Input
          icon={<Icon name="Search" size={17} />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search by procedure, code, or vehicle...')}
          inputSize="lg"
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
                onClick={() => choose(keyOf(p))}
                className={
                  'flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-[8px] border px-3 py-2 text-start focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright ' +
                  (selected ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading')
                }
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold leading-5">{titleOf(p)}</span>
                  <span className={'truncate text-xs ' + (selected ? '' : 'text-muted')}>{t(p.make)}</span>
                </span>
                {p.tsb ? <StatusChip tone="attention">{t('TSB')}</StatusChip> : null}
              </button>
            )
          })}
        </div>
      )}
    </Card>
  )

  const both = useBothWords()
  const title = guide ? both(guide.title, guide.titleAr) : open ? both(open.title, open.ar) : null
  const facts = guide
    ? { vehicle: guide.vehicle, category: guide.category, code: guide.code, bulletin: guide.bulletin }
    : open
      ? { vehicle: open.make, category: open.cat, code: open.id, bulletin: open.tsb }
      : null
  const warning = guide ? both(guide.warning, guide.warningAr) : null
  const values: GuideValues | null =
    guide ??
    (open && !repairGuidesApi
      ? {
          torque: open.torque || null,
          torqueAr: open.ar_torque || null,
          minutes: open.mins || null,
          stepCount: open.steps || null,
          values: [],
          tools: null,
          toolsAr: null,
          partNumber: null,
        }
      : null)

  const minutes = guide?.minutes ?? open?.mins

  const header =
    title && facts ? (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
          <h2 className="m-0 break-words font-display text-2xl font-bold leading-8 text-heading"><bdi>{title.first}</bdi></h2>
          <span className="text-[15px] text-muted">
            {title.second ? <><bdi>{title.second}</bdi> · </> : null}
            {[facts.vehicle, facts.category].filter(Boolean).map((part) => <span key={part}><bdi>{t(part as string)}</bdi> · </span>)}
            <span dir="ltr" className="font-mono">{facts.code}</span>
          </span>
          {guide?.inUse ? (
            <span className="text-[15px] text-muted">
              {guide.inUse.byName ? <>{t('In use by')} <bdi>{guide.inUse.byName}</bdi> · </> : <>{t('In use on')} </>}
              {guide.inUse.jobCardId === jobRef ? (
                <span dir="ltr" className="font-mono">{guide.inUse.jobCode}</span>
              ) : (
                <Link
                  to={guideHref(guide.id, guide.inUse.jobCardId)}
                  aria-label={`${t('Open the steps ticked on job card')} ${guide.inUse.jobCode}`}
                  className="font-mono font-semibold text-blue-ink"
                  dir="ltr"
                >
                  {guide.inUse.jobCode}
                </Link>
              )}
            </span>
          ) : null}
        </div>
        {guide && mayWrite ? (
          <Button variant="outline" onClick={() => edit(guide)}>
            <Icon name="Pencil" size={16} />
            {t('Edit guide')}
          </Button>
        ) : null}
      </div>
    ) : null

  const detail =
    editing ? (
      <RepairGuideEditor
        guide={editing.guide}
        draft={editing.draft}
        onDraft={(change) => setEditing((now) => now && { ...now, draft: change(now.draft) })}
        onCancel={() => setEditing(null)}
        onSaved={(saved) => choose(saved.id)}
      />
    ) : openKey === null ? (
      <Card className="p-6">
        <EmptyState
          icon="BookOpen"
          title={t('Choose a guide')}
          description={t('Pick a procedure from the library to see its values.')}
        />
      </Card>
    ) : (
      <section aria-label={t('Repair guide')} className="flex flex-col gap-4">
        {facts?.bulletin ? (
          <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />} className="self-start">
            {t('Service bulletin')}
          </StatusChip>
        ) : null}
        {warning?.first ? (
          <div role="note" aria-label={t('Safety warning')} className="flex gap-2.5 rounded-lg border border-solid border-orange-tint-border bg-orange-tint px-4 py-3.5 text-[13px] font-semibold text-orange-ink">
            <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
            <p className="m-0 flex min-w-0 flex-col items-start break-words">
              <bdi>{warning.first}</bdi>
              {warning.second ? <bdi>{warning.second}</bdi> : null}
            </p>
          </div>
        ) : null}
        {guide ? (
          <RepairGuideSteps key={`${guide.id}:${jobRef ?? ''}`} guide={guide} jobRef={jobRef} onJob={(job) => go({ job })} />
        ) : whole.isError ? (
          <Card className="p-6">
            <ErrorState title={t("Couldn't load this")} description={whole.error.message} onRetry={() => void whole.refetch()} />
          </Card>
        ) : whole.isLoading || procedures.isLoading ? (
          <Loading label="Loading guide..." />
        ) : open ? (
          <NotAvailable
            title="Step checklist"
            reason="Guide steps and their ticks are kept on the server. This build is not connected to one, so only the library’s values are shown."
          />
        ) : (
          <Card className="p-6"><EmptyState icon="SearchX" title={t('This guide is not in the library')} /></Card>
        )}
      </section>
    )
  const valuesCard = values && !editing ? <GuideValuesCard guide={values} /> : null

  /* The board's crumb is «Inspection templates», the screen it is reached
   * from; a role that cannot open that screen gets the dashboard instead of a
   * link it would be refused. */
  const crumbs: BoardCrumb[] = canScreen('Vehicle-Checklist')
    ? [{ label: 'Inspection templates', to: '/vehicle-checklist' }]
    : [{ label: 'Dashboard', to: '/dashboard' }]

  const newGuide = mayWrite && !editing ? (
    <Button variant="outline" onClick={() => edit(null)}>
      <Icon name="Plus" size={16} />
      {t('New guide')}
    </Button>
  ) : null

  return (
    <BoardPage
      crumbs={crumbs}
      title="Repair guide"
      subtitle={
        isMobile && facts ? (
          [facts.vehicle, minutes ? `${minutes} ${t('min')}` : null].filter(Boolean).join(' · ')
        ) : <>
          {rtl ? <span lang="en">Repair guide · </span> : null}
          {t('Procedures, torque specs and service bulletins')}
        </>
      }
      backTo={crumbs[0].to}
      ownsChrome={false}
      actions={newGuide}
    >
      {isMobile ? (
        /* A phone is the library OR one guide, never both: side by side they
         * stack, and the wide layout's first panel is the guide — which, with
         * nothing chosen yet, is an empty panel a technician has to scroll
         * past to reach the list. So the list is the screen until a guide is
         * picked, and the guide then replaces it with a way back. */
        <div className="flex flex-col gap-3">
          {editing || openKey !== null ? (
            <>
              {editing ? null : (
                <Button variant="outline" size="lg" onClick={() => choose(null)}>
                  <Icon name="ArrowLeft" size={16} className="rtl:rotate-180" />
                  {t('Back to the library')}
                </Button>
              )}
              {editing ? null : header}
              {detail}
              {valuesCard}
            </>
          ) : (
            <>
              {library}
              {newGuide}
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
        {editing ? null : header}
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{detail}</div>
          {/* Away while a guide is being written: picking another would throw
            * the draft away. */}
          {editing ? null : (
            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
              {valuesCard}
              {library}
            </div>
          )}
        </div>
        </div>
      )}
    </BoardPage>
  )
}
