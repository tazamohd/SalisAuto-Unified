import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { Bilingual } from '@/components/ui/Bilingual'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { WORKSHOP_STAGES, WorkflowStepper, type WorkshopStage } from '@/components/ui/WorkflowStepper'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { railLabelFor, type JobRow } from './stages'

/** The workshop floor tablet (MASTER §11): a landscape tablet at the vehicle,
 *  1180 × 820 in the design. Between the phone layout (≤ 860 px) and a desk
 *  monitor, in landscape only — a portrait tablet reads the phone layout's
 *  single column better than a squeezed rail. */
export const WORKSHOP_TABLET_QUERY = '(min-width: 900px) and (max-width: 1280px) and (orientation: landscape)'

export function useIsWorkshopTablet(): boolean {
  return useMediaQuery(WORKSHOP_TABLET_QUERY)
}

/** The job card as every stage screen identifies it (MASTER §1.4 "the job card
 *  is the spine"): the job ID as a mono link to the card, the plate in its
 *  bordered tag, the vehicle and the customer, and the card's own stage.
 *
 *  The plate is not on the job row — the job names its vehicle rather than
 *  linking it — so it comes from the same exact-match search the check-in and
 *  the job card already run (`vehicles` by the customer's name, matched on
 *  make and owner). Same query key, so a screen that runs it too shares the
 *  one request. A vehicle with no register entry shows no plate tag rather
 *  than a dash dressed as one. */
function JobIdentity({ job, screenStage }: { job: JobRow; screenStage: WorkshopStage }) {
  const { t } = usePreferences()
  const vehicles = useCollection(
    'vehicles',
    { q: job.cust ?? '', pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(job.cust) },
  )
  const vehicle = (vehicles.data ?? []).find((row) => row.make === job.veh && row.owner === job.cust)
  const cardStage = railLabelFor(job.stage)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-body" data-testid="stage-job-identity">
      <MonoId id={job.id} to={`/job-card-detail?id=${encodeURIComponent(job.id)}`} />
      {vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : null}
      <span className="min-w-0 truncate font-semibold text-heading">{job.veh}</span>
      {job.cust ? <span className="min-w-0 truncate text-muted">{job.cust}</span> : null}
      {/* The rail marks the screen's own stage; when the card itself stands
       * elsewhere — opened from history, or already moved on — the chip says
       * where, so the rail is never read as the record's state. */}
      {job.stage && cardStage !== screenStage ? (
        <StatusChip tone={statusTone(job.stage)}>
          {t('Job card at')}: {t(cardStage)}
        </StatusChip>
      ) : null}
    </div>
  )
}

/** The top of every workshop stage screen (stages 1, 2, 3, 5 and 6; repair
 *  lives on the job card).
 *
 *  - desktop and tablet: back link, the bilingual page title, the job's
 *    identity strip and the six-stage `WorkflowStepper` with this screen's
 *    stage current;
 *  - phone: the navy app bar takes the title and «n من 6», and the six-segment
 *    `StageProgressBar` stands in for the stepper.
 *
 *  `stage` is the screen's own stage, not the card's: the rail tells the user
 *  where in the flow this screen sits, and `JobIdentity` reports the card's
 *  actual stage beside it when the two differ. */
export function StageHeader({
  stage,
  title,
  titleEn,
  job,
  meta,
  className,
}: {
  stage: WorkshopStage
  /** English source string for the page title; translated here. */
  title: string
  /** The English line under the Arabic title. */
  titleEn: string
  job: JobRow | undefined
  /** End-of-header slot: a progress count, an autosave note. */
  meta?: ReactNode
  className?: string
}) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const n = WORKSHOP_STAGES.indexOf(stage) + 1
  const total = WORKSHOP_STAGES.length
  const caption = rtl ? `${n} ${t('of')} ${total} · ${n} of ${total}` : `${n} of ${total}`
  useMobileAppBar({ title: t(title), caption })

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {isMobile ? (
        <StageProgressBar current={n} total={total} className="px-0 py-0" />
      ) : (
        <BackLink to="/job-cards" label="Back to Job Cards" />
      )}
      <PageHeader title={title} titleEn={titleEn} compact={isMobile} subtitle={undefined}>
        {meta}
      </PageHeader>
      {job ? <JobIdentity job={job} screenStage={stage} /> : null}
      {isMobile ? null : <WorkflowStepper current={stage} />}
    </div>
  )
}

/** The stage's action row: secondary actions inline, and the one orange
 *  primary — on a phone in the fixed `BottomActionBar` (52 px), on a desk at
 *  the row's end. `tablet` raises the bar's controls to the 64 px floor size. */
export function StageActions({
  primary,
  secondary,
  note,
  className,
}: {
  /** The view's single primary button. Null renders no bar. */
  primary: ReactNode
  /** Secondary or ghost buttons, before the primary. */
  secondary?: ReactNode
  /** A line beside the actions — why the primary is disabled, where it leads. */
  note?: ReactNode
  className?: string
}) {
  const isMobile = useIsMobile()
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {note ? <div className="text-[13px] text-muted">{note}</div> : null}
      <div className={cn('flex gap-3', isMobile ? 'flex-col' : 'flex-wrap items-center justify-end')}>
        {secondary}
        {primary ? <BottomActionBar>{primary}</BottomActionBar> : null}
      </div>
    </div>
  )
}

/** A bilingual section title for a panel: Arabic primary, English under it. */
export function SectionTitle({ en, ar, icon }: { en: string; ar?: string; icon?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {icon}
      <Bilingual en={en} ar={ar} as="span" />
    </span>
  )
}
