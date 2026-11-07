import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { WorkflowStepper, WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  MAX_PAGE_SIZE,
  queryKeys,
  useCollection,
  useEntity,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageSegments } from './stage-chrome'
import { railIndexFor } from './stages'
import { useJobStage } from './useJobStage'
import { transitionFailureMessage } from './api'
import { createInspectionFinding, type InspectionSeverity } from './inspection-api'
import {
  CategoryPanel,
  EvidencePanel,
  ResultPanel,
  keyOf,
  verdictOf,
  type Finding,
  type MediaRow,
  type Parts,
  type Verdict,
} from './inspection-parts'

/** Multi-point inspection checklist — stage 2 of the workshop rail.
 *
 *  Findings feed the estimate, so this is where a repair's scope is decided.
 *
 *  THE CHECKLIST IS NOT TAKEN FROM THE BOARDS, AND THAT IS DELIBERATE. The
 *  boards draw four categories over fifteen points; this keeps the app's six
 *  over twenty-two. A finding is joined to its checklist point by its
 *  `category` and `item` strings, which is what `findingByKey` matches on — so
 *  renaming a point orphans every finding already recorded against the old
 *  name, and the screen would show a re-inspection as owed on work a
 *  technician had already done. The boards also split the brake pads front and
 *  rear and drop the shock absorbers, the fluids and the body walk entirely;
 *  adopting that would narrow what an inspection covers, which is a product
 *  decision and not a reskin. Same reasoning as JobCards' priority column:
 *  matching an artboard exactly is not worth losing real coverage. */
const CATEGORIES = [
  {
    icon: 'Cog',
    label: 'Engine & Transmission',
    items: ['Oil Level', 'Coolant', 'Transmission Fluid', 'Engine Noise'],
  },
  {
    icon: 'Disc',
    label: 'Brakes & Suspension',
    items: ['Brake Pads', 'Brake Discs', 'Brake Fluid', 'Shock Absorbers'],
  },
  { icon: 'CircleDot', label: 'Tires & Wheels', items: ['Tire Tread', 'Tire Pressure', 'Wheel Alignment'] },
  {
    icon: 'Zap',
    label: 'Electrical & Lighting',
    items: ['Battery', 'Headlights', 'Tail Lights', 'Indicators'],
  },
  { icon: 'Droplets', label: 'Fluids & Filters', items: ['Coolant', 'Power Steering', 'Air Filter'] },
  {
    icon: 'Car',
    label: 'Body & Interior',
    items: ['Windshield', 'Paint Condition', 'Interior Trim', 'Seats'],
  },
] as const

type VehicleRow = RowOf<'vehicles'>
type TechnicianRow = RowOf<'technicians'>

export function WorkshopInspection() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3): recording a finding, editing its severity and
   * notes, and attaching media are all `jobcards:e` on the server
   * (`routes/inspection.ts` — creation included; there is no `jobcards:c`
   * route here). The choice controls are hidden, not disabled, from a role
   * without the grant; `stage.mayAdvance` carries the live-API half for the
   * roles that hold it. */
  const { can } = useSession()
  const mayInspect = can('jobcards', 'e')
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const stage = useJobStage()
  const job = stage.job
  const jobRef = job?._id ?? job?.id ?? ''

  const findingsQuery = useCollection('inspectionFindings', { filter: { jobCardId: jobRef } })
  const findings = (findingsQuery.data ?? []) as readonly Finding[]
  const mediaQuery = useCollection('inspectionMedia', { filter: { jobCardId: jobRef } })
  const media = (mediaQuery.data ?? []) as readonly MediaRow[]
  const updateFinding = useUpdate('inspectionFindings')

  /* The boards name the vehicle's plate in the header and the technician in
   * the subtitle. Neither is on the job row: the plate belongs to the vehicle
   * record, searched by the customer's name and matched exactly the way
   * `JobCardDetail` does it, and the technician is linked by id. Both are
   * absent rather than guessed when the lookup does not answer — on a demo
   * build no card is assigned, so the technician line is correctly missing. */
  const byCustomer = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const vehicles = useCollection('vehicles', byCustomer, { enabled: Boolean(job?.cust) })
  const technicianQuery = useEntity('technicians', job?.assignedTechId ?? undefined)
  const vehicle = (vehicles.data as readonly VehicleRow[] | undefined)?.find(
    (row) => row.make === job?.veh && row.owner === job?.cust
  )
  const technician = job?.assignedTechId
    ? (technicianQuery.data as TechnicianRow | undefined)
    : undefined

  const [busyKeys, setBusyKeys] = useState<ReadonlySet<string>>(new Set())

  const findingByKey = useMemo(() => {
    const map = new Map<string, Finding>()
    for (const finding of findings) map.set(keyOf(finding.category, finding.item), finding)
    return map
  }, [findings])

  const mediaByFinding = useMemo(() => {
    const map = new Map<string, MediaRow[]>()
    for (const row of media) {
      const list = map.get(row.findingId) ?? []
      list.push(row)
      map.set(row.findingId, list)
    }
    return map
  }, [media])

  const { checked, total } = useMemo(() => {
    const all = CATEGORIES.flatMap((category) =>
      category.items.map((item) => keyOf(category.label, item))
    )
    return { checked: all.filter((key) => findingByKey.has(key)).length, total: all.length }
  }, [findingByKey])

  /* The three counters every board puts above the checklist, over the findings
   * on this card rather than over the twenty-two points — an unanswered point
   * is not an "OK". */
  const counts = useMemo(() => {
    const tally = { ok: 0, monitor: 0, repair: 0 }
    for (const finding of findingByKey.values()) tally[verdictOf(finding.severity)] += 1
    return tally
  }, [findingByKey])

  function markBusy(key: string, busy: boolean) {
    setBusyKeys((previous) => {
      const next = new Set(previous)
      if (busy) next.add(key)
      else next.delete(key)
      return next
    })
  }

  async function applyVerdict(
    category: string,
    item: string,
    verdict: Verdict,
    severity?: InspectionSeverity
  ) {
    const key = keyOf(category, item)
    /* The board's third button records the first repair rung; the escalation
     * chips under the row move it up from there. */
    const resolved: InspectionSeverity =
      verdict === 'ok' ? 'ok' : verdict === 'monitor' ? 'monitor' : (severity ?? 'attention')
    const existing = findingByKey.get(key)
    markBusy(key, true)
    try {
      if (existing?._id) {
        await updateFinding.mutateAsync({ id: existing._id, patch: { severity: resolved } })
      } else {
        await createInspectionFinding(jobRef, { category, item, severity: resolved })
        await client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      }
    } catch (cause) {
      toast.show({
        title: t('Could not save'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      markBusy(key, false)
    }
  }

  async function saveNotes(finding: Finding, patch: { internalNote?: string; customerNote?: string }) {
    if (!finding._id) return
    try {
      await updateFinding.mutateAsync({ id: finding._id, patch })
    } catch (cause) {
      toast.show({
        title: t('Could not save notes'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    }
  }

  async function submit() {
    // An inspection that recorded nothing is worse than none — the estimate
    // would be built on it.
    if (checked < total) {
      toast.show({
        title: t('Incomplete inspection'),
        description: `${checked}/${total} ${t('checks recorded')}`,
        error: true,
      })
      return
    }
    await stage.advance('estimate', {
      reason: `inspection ${checked}/${total}, ${counts.repair} repair`,
      then: '/workshop-estimate',
    })
  }

  const parts: Parts = {
    categories: CATEGORIES,
    findingByKey,
    mediaByFinding,
    media,
    counts,
    checked,
    total,
    mayInspect,
    busyKeys,
    rowDisabled: !stage.mayAdvance,
    setVerdict: (category, item, verdict, severity) =>
      void applyVerdict(category, item, verdict, severity),
    saveNotes: (finding, patch) => void saveNotes(finding, patch),
  }

  const states = (
    <>
      {/* The saved-findings read's states (BLK-013 pack U): a failure offers
        * the retry, and a job nobody has inspected yet says so rather than
        * presenting an unticked checklist as a result. */}
      {findingsQuery.isError ? (
        <ErrorState
          title={t("Couldn't load saved findings for this job — new ones will still save.")}
          description={findingsQuery.error?.message}
          onRetry={() => void findingsQuery.refetch()}
        />
      ) : findingsQuery.isLoading ? (
        <Loading inline label={t('Loading saved findings...')} />
      ) : job && findings.length === 0 ? (
        <EmptyState
          icon="SearchCheck"
          title="No findings recorded yet"
          description="Mark each check below. A verdict is saved as soon as you choose it."
        />
      ) : null}
    </>
  )

  if (isMobile) {
    return (
      <MobileLayout
        parts={parts}
        states={states}
        stage={stage}
        submit={() => void submit()}
        plate={vehicle?.plate}
      />
    )
  }
  return (
    <DesktopLayout
      parts={parts}
      states={states}
      stage={stage}
      submit={() => void submit()}
      plate={vehicle?.plate}
      technician={technician?.name}
    />
  )
}

interface LayoutProps {
  parts: Parts
  states: ReactNode
  stage: ReturnType<typeof useJobStage>
  submit: () => void
  plate?: string
}

/* ----------------------------------------------------------------- desktop */

/** `Inspection.dc.html`, and `Inspection.Tablet.dc.html` through the `tablet:`
 *  variant.
 *
 *  ONE COMPOSITION SERVES BOTH, which is what the variant is for. The tablet
 *  board is 1180×820 landscape — a desktop layout whose tablet-ness is target
 *  size, not width — so the difference it draws is bigger targets: the back
 *  crumb, the three choices on every row, the per-row photo control and the
 *  call to action all grow under `(pointer: coarse) and (min-width: 861px)`.
 *  Verified in the built CSS rather than the source, because a Tailwind
 *  utility that matches no variant emits nothing and says nothing about it:
 *  the variant now compiles to a real pointer-and-width media query wrapping
 *  the tablet rules.
 *
 *  What the tablet board draws that this does not: its own navy header and its
 *  260px one-section-at-a-time rail. The desktop grid already shows all six
 *  categories at once, so the rail would be a second way to reach the same
 *  rows, and the shell owns the header above every desktop route. */
function DesktopLayout({
  parts,
  states,
  stage,
  submit,
  plate,
  technician,
}: LayoutProps & { technician?: string }) {
  const { t } = usePreferences()
  const { job } = stage

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link
            to="/job-cards"
            className="flex items-center text-muted no-underline hover:text-salis-blue tablet:min-h-14"
          >
            {t('Job cards')}
          </Link>
          <span aria-hidden>/</span>
          {job ? (
            <>
              <Link
                to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
                dir="ltr"
                className="font-mono text-muted no-underline hover:text-salis-blue"
              >
                {job.id}
              </Link>
              <span aria-hidden>/</span>
            </>
          ) : null}
          <span aria-current="page" className="font-semibold text-heading">
            {t('Inspection')}
          </span>
        </nav>
        <span className="flex-1" />
        {/* The board's vehicle and plate. The plate is read back off the
            vehicle record, so it is simply absent on a card whose vehicle the
            search cannot match. */}
        {job ? (
          <span className="text-label text-muted">
            {job.veh}
            {plate ? (
              <>
                {' · '}
                <span dir="ltr" className="font-mono font-semibold text-heading">
                  {plate}
                </span>
              </>
            ) : null}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">
            {t('Multi-point inspection')}
          </h1>
          {technician ? (
            <span className="text-copy text-muted">
              {t('Technician')}: {technician}
            </span>
          ) : null}
        </div>
        <Legend />
      </div>

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      {states}

      <div className="flex flex-wrap items-start gap-6">
        <div className="grid min-w-0 flex-[999_1_560px] grid-cols-1 gap-4 xl:grid-cols-2">
          {parts.categories.map((category) => (
            <CategoryPanel key={category.label} category={category} parts={parts} />
          ))}
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <ResultPanel {...parts} />
          <EvidencePanel {...parts} />
          {parts.mayInspect ? (
            <Button size="lg" className="tablet:h-16" onClick={submit} disabled={stageBusy(stage)}>
              <Icon name="FileText" size={18} />
              {t(stageLabel(stage, 'Build estimate'))}
            </Button>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

/** The three readings the boards key the whole checklist on, named in words
 *  beside their dot — a coloured disc is nothing to a screen reader, so the
 *  discs are decorative and the words carry it. */
function Legend() {
  const { t } = usePreferences()
  const entries: readonly { label: string; dot: string }[] = [
    { label: 'OK', dot: 'bg-salis-blue' },
    { label: 'Monitor', dot: 'bg-chip border border-border-strong' },
    { label: 'Needs repair', dot: 'bg-salis-orange' },
  ]
  return (
    <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-label text-muted">
      {entries.map((entry) => (
        <li key={entry.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn('h-3 w-3 rounded-full', entry.dot)} />
          {t(entry.label)}
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `Inspection.Mobile.dc.html`: navy sub-header, a strip holding the stage bar
 *  and the three counters, one scrolling column of category cards, the action
 *  pinned under it.
 *
 *  `/workshop-inspection` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main`. */
function MobileLayout({ parts, states, stage, submit, plate }: LayoutProps) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const { job } = stage
  const index = railIndexFor(job?.stage)
  const counters: readonly { label: string; value: number; tone: string }[] = [
    { label: 'OK', value: parts.counts.ok, tone: 'bg-blue-tint text-salis-blue-ink' },
    { label: 'Monitor', value: parts.counts.monitor, tone: 'bg-chip text-body' },
    { label: 'Needs repair', value: parts.counts.repair, tone: 'bg-orange-tint text-salis-orange-ink' },
  ]

  return (
    <>
      <MobileSubHeader
        backTo="/workshop-check-in"
        title={t('Multi-point inspection')}
        subtitle={
          <>
            {t('Progress')} <span dir="ltr">{index + 1}</span>/
            <span dir="ltr">{WORKSHOP_STAGES.length}</span>
            {plate ? (
              <>
                {' · '}
                <span dir="ltr" className="font-mono">
                  {plate}
                </span>
              </>
            ) : null}
          </>
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws no overflow control, and no other way to
                 reach navigation either. But the tablet gate requires a
                 visible menu button on every app-shell route at a mobile
                 width, ratcheted at zero across 441 routes, and a stage screen
                 is one of them — so the control is added rather than the gate
                 changed, exactly as the check-in board's was. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      {/* The board's own strip: the six-segment bar over the three counters. */}
      <div className="flex flex-shrink-0 flex-col gap-2.5 border-b border-border bg-card px-4 py-2.5 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageSegments index={index} />
        <div className="grid grid-cols-3 gap-1.5 text-center">
          {counters.map((counter) => (
            <span
              key={counter.label}
              className={cn(
                'rounded-lg px-1 py-1.5 font-action text-label font-semibold',
                counter.tone
              )}
            >
              <span dir="ltr" className="font-mono">
                {counter.value}
              </span>{' '}
              {t(counter.label)}
            </span>
          ))}
        </div>
      </div>

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageNotice stage={stage} />
        {states}
        {parts.categories.map((category) => (
          <CategoryPanel key={category.label} category={category} parts={parts} />
        ))}
        {/* The phone board has no room for the Result panel's counters — they
            are in the strip above — but the evidence the card carries is worth
            the same line it gets on the desktop board. */}
        <EvidencePanel {...parts} />
      </div>

      <MobileActionBar
        primary={
          <Button size="lg" onClick={submit} disabled={stageBusy(stage) || !parts.mayInspect}>
            <Icon name="FileText" size={18} />
            {t(stageLabel(stage, 'Build estimate'))}
          </Button>
        }
      />
    </>
  )
}

/* The board's 52px add-photo button in the action bar is absent for the same
 * reason the desktop aside's add tile is: a photo is uploaded against a
 * finding, and the action bar has no finding in hand. The per-row control in
 * `inspection-parts.tsx` is where one is attached.
 *
 * Also absent, and recorded as owed in WAVE-0: the Result panel's measurement
 * list (pad thickness, tread depth, battery voltage) and its fault-code line.
 * `inspectionFindingRow` carries no reading or unit, and `ObdReadingRow` is
 * keyed by device with no link to a job card or a vehicle — so "no fault
 * codes" would be an assertion about a customer's car made from nothing. */
