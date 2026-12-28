import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BiLabel, biLabelBoth } from '@/components/ui/BiLabel'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader, type PageHeaderMeta } from '@/components/ui/PageHeader'
import { Breadcrumbs, type Crumb } from '@/components/ui/Breadcrumbs'
import { PlateTag } from '@/components/ui/PlateTag'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { WORKSHOP_STAGES, WorkflowStepper, type WorkshopStage } from '@/components/ui/WorkflowStepper'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { cn } from '@/lib/cn'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { StageNotice } from './StageNotice'
import { useJobVehicle } from './jobLinks'
import { RAIL_STAGES, STAGE_ROUTES, STAGE_ROUTE_SCREENS, railLabelFor, type JobRow } from './stages'
import type { JobStageValue } from './useJobStage'


/** The frame the six stage screens share.
 *
 *  Each of them used to assemble the same five things by hand — a back link, a
 *  header, the stage rail, the notice, then its own form — and each did it a
 *  little differently: two hand-rolled the header, one dropped the rail, the
 *  primary button sat wherever the last edit left it. This puts the skeleton in
 *  one place. The header is compact because a stage screen is a step inside a
 *  job card, not a destination of its own; breadcrumbs say so on a desktop and
 *  the back link says so on a phone (the header picks). The primary action
 *  lives in a footer row on a desktop and in a 48px bar pinned to the bottom of
 *  a phone, where a thumb expects it. */
export const WORKSHOP_CRUMBS = [
  { label: 'Workshop' },
  { label: 'Job Cards', to: '/job-cards' },
] as const

export function StageFrame({
  icon,
  title,
  stage,
  subtitle,
  meta,
  actions,
  notice,
  children,
  className,
}: {
  icon: string
  /** English source string. */
  title: string
  stage: JobStageValue
  /** Defaults to "JC · customer" from the resolved job card. */
  subtitle?: ReactNode
  meta?: readonly PageHeaderMeta[]
  /** The stage's buttons — one primary, at most one secondary. */
  actions?: ReactNode
  /** Sits between the rail and the form: a draft caption, a duty warning. */
  notice?: ReactNode
  children: ReactNode
  className?: string
}) {
  const isMobile = useIsMobile()
  const job = stage.job

  return (
    <div className={cn('flex max-w-[1200px] animate-fade-up flex-col gap-5 motion-reduce:animate-none sm:gap-6', className)}>
      <PageHeader
        variant="compact"
        icon={icon}
        title={title}
        breadcrumbs={WORKSHOP_CRUMBS}
        back={{ to: '/job-cards', label: 'Back to Job Cards' }}
        subtitle={subtitle ?? <JobLine job={job} />}
        meta={meta}
      />

      <StageRail job={job} current={stage.stageLabel} />

      <StageNotice stage={stage} />
      {notice}

      {children}

      {actions ? isMobile ? <StageActionBar>{actions}</StageActionBar> : (
        <div className="flex flex-wrap items-center justify-end gap-3">{actions}</div>
      ) : null}
    </div>
  )
}

/** The workshop floor tablet (MASTER §11): a landscape tablet at the vehicle,
 *  1180 × 820 in the design. Between the phone layout (≤ 860 px) and a desk
 *  monitor, in landscape only — a portrait tablet reads the phone layout's
 *  single column better than a squeezed rail. */
const WORKSHOP_TABLET_QUERY = '(min-width: 900px) and (max-width: 1280px) and (orientation: landscape)'

export function useIsWorkshopTablet(): boolean {
  return useMediaQuery(WORKSHOP_TABLET_QUERY)
}

/** The job card as every stage screen identifies it (MASTER §1.4 "the job card
 *  is the spine"): the job ID as a mono link to the card, the plate in its
 *  bordered tag, the vehicle and the customer, and the card's own stage.
 *
 *  The plate is not on the job row. It comes from the vehicle the card is
 *  linked to by id, and — for an older card that was never linked — from the
 *  one vehicle that matches its name, when exactly one does (`jobLinks.ts`,
 *  the same rule the check-in and the job card apply). Two of a customer's
 *  cars with the same label show no plate rather than one of the two. A
 *  vehicle with no register entry shows no plate tag rather than a dash
 *  dressed as one. */
function JobIdentity({
  job,
  screenStage,
  showPlate,
}: {
  job: JobRow
  screenStage: WorkshopStage
  showPlate: boolean
}) {
  const { t } = usePreferences()
  const { vehicle } = useJobVehicle(showPlate ? job : undefined)
  const cardStage = railLabelFor(job.stage)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-body" data-testid="stage-job-identity">
      <MonoId id={job.id} to={`/job-card-detail?id=${encodeURIComponent(job.id)}`} />
      {showPlate && vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : null}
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

/** "A3F8B2C1 · Ahmed Al-Rashid", pinned LTR; an em dash until the card loads. */
function JobLine({ job }: { job: JobRow | undefined }) {
  return <span dir="ltr">{job ? `${job.id} · ${job.cust}` : '—'}</span>
}

/** The six-step rail, with the steps already passed drawn as links into their
 *  screens for this job card.
 *
 *  The shared `WorkflowStepper` draws the same rail but knows nothing about
 *  routes; this is the workshop's own copy of it with links, and the two are
 *  kept visually identical on purpose (same dots, same weights, same rule)
 *  so a job card looks the same on every screen that shows it. */
export function StageRail({
  job,
  current,
  className,
}: {
  job: JobRow | undefined
  /** The rail label to mark as current. */
  current: string
  className?: string
}) {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const currentIndex = WORKSHOP_STAGES.indexOf(current as (typeof WORKSHOP_STAGES)[number])
  const query = job ? `?id=${encodeURIComponent(job.id)}` : ''

  return (
    <Card className={cn('flex items-center overflow-x-auto rounded-lg px-3 py-3 sm:px-6 sm:py-4', className)}>
      <ol aria-label={t('Workshop stages')} className="flex w-full min-w-max list-none items-center gap-1 p-0 sm:min-w-0 sm:gap-0">
        {RAIL_STAGES.map((stage, index) => {
          const isCurrent = index === currentIndex
          const isDone = index < currentIndex
          const route = STAGE_ROUTES[stage.id]
          const linked = Boolean(job) && Boolean(route) && isDone && canScreen(STAGE_ROUTE_SCREENS[stage.id])
          const body = (
            <>
              <span
                className={cn(
                  'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full',
                  isCurrent
                    ? 'bg-salis-gradient text-white shadow-[0_2px_8px_rgba(10,94,215,.3)]'
                    : isDone
                      ? 'bg-salis-blue text-white'
                      : 'border-[1.5px] border-border-strong bg-inset text-muted'
                )}
              >
                {isDone ? (
                  <Icon name="Check" size={12} strokeWidth={3} />
                ) : (
                  <span className={cn('text-[11px]', isCurrent ? 'font-bold' : 'font-semibold')}>
                    {index + 1}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'font-action text-xs font-semibold',
                  isCurrent ? 'text-salis-blue' : isDone ? 'text-heading' : 'text-muted'
                )}
              >
                {t(stage.label)}
              </span>
            </>
          )
          const shape = 'flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded px-1 sm:gap-2'
          return (
            <li key={stage.id} className="flex min-w-0 flex-1 items-center">
              {linked ? (
                <Link
                  to={`${route}${query}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    shape,
                    'no-underline transition-colors hover:text-salis-blue hover:no-underline',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2'
                  )}
                >
                  {body}
                </Link>
              ) : (
                <div className={shape} aria-current={isCurrent ? 'step' : undefined}>
                  {body}
                </div>
              )}
              {index < RAIL_STAGES.length - 1 ? (
                <div className={cn('mx-2.5 h-0.5 flex-1 rounded-sm', isDone ? 'bg-salis-blue' : 'bg-border')} />
              ) : null}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/** The phone's action bar: pinned to the bottom of the scroll, 48px controls,
 *  above the safe-area inset. Children are the stage's buttons; each grows to
 *  share the width so two of them read as one row. */
export function StageActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-sticky -mx-4 -mb-4 mt-2 flex items-center gap-2 border-t border-border bg-card/95 px-4 py-2 backdrop-blur',
        'pb-[calc(.5rem+env(safe-area-inset-bottom))] [&>*]:min-h-[48px] [&>*]:flex-1',
        className
      )}
    >
      {children}
    </div>
  )
}

/** The stage boards' desktop trail: Job cards, the card's own code linking to
 *  the card, then this page (`Inspection.dc.html`, `Estimate.dc.html`,
 *  `QualityCheck.dc.html`, `Delivery.dc.html`). The code crumb is drawn only
 *  once the card has resolved — never a placeholder code. */
export function stageCrumbs(title: string, job: JobRow | undefined): Crumb[] {
  return [
    { label: 'Job Cards', to: '/job-cards' },
    ...(job ? [{ label: job.id, to: `/job-card-detail?id=${encodeURIComponent(job.id)}`, code: true }] : []),
    { label: title },
  ]
}

/** The top strip of a stage screen that composes its own title: the boards'
 *  trail on a desk, the six-segment `StageProgressBar` on a phone, where the
 *  shell's app bar is the header. */
export function StageTrail({ stage, title, job }: { stage: WorkshopStage; title: string; job: JobRow | undefined }) {
  const isMobile = useIsMobile()
  /* 4.4.2 (RQ4) — the phone's six segments mark the CARD's stage, exactly as
   * the desktop stepper does, so the two agree on the same screen. */
  const current = (job?.stage ? railLabelFor(job.stage) : stage) as WorkshopStage
  if (isMobile) {
    return <StageProgressBar current={WORKSHOP_STAGES.indexOf(current) + 1} total={WORKSHOP_STAGES.length} className="px-0 py-0" />
  }
  return <Breadcrumbs separator="slash" items={stageCrumbs(title, job)} />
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
 *  `stage` is the screen's own stage, and it is what the rail falls back to
 *  when the card records none. The rail itself marks **the card's** stage
 *  (4.4.2 · RQ4): a rail that marks the screen's stage tells the reader the
 *  card is at quality check when the record says it is at repair, and the
 *  whole workshop reads the card's position off that rail. `JobIdentity` says
 *  beside it where the card really stands, so the two facts never read as
 *  one. */
export function StageHeader({
  stage,
  title,
  titleEn,
  job,
  meta,
  showPlate = true,
  breadcrumb,
  rail,
  dual,
  subtitle,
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
  /** False where the screen's own vehicle panel already shows the plate. */
  showPlate?: boolean
  /** Desktop trail above the title. Defaults to the boards' own «بطاقات العمل
   *  / JC-… / <page>» (`stageCrumbs`); check-in, which opens before the card
   *  is anyone's destination, passes its two-crumb trail. */
  breadcrumb?: readonly Crumb[]
  /** Desktop rail in place of the six-stage stepper, for a stage whose board
   *  continues the rail past the workshop (delivery into billing). */
  rail?: ReactNode
  /** Draw the title the way the Workshop Flow canvas does: both languages in
   *  the one heading, the session's first — «Vehicle Delivery · تسليم
   *  المركبة». A screen opts in once its board is ported; the phone app bar
   *  keeps the single-language title, which is all its one line can hold. */
  dual?: boolean
  /** Already translated: the line under the title, such as who is reviewing. */
  subtitle?: string
  className?: string
}) {
  const { t, rtl, ar } = usePreferences()
  const isMobile = useIsMobile()
  /* 4.4.2 (RQ4) — the rail marks the CARD's stage, not the screen's: the
   * stepper is read as the card's place in the flow. A card that records no
   * stage falls back to the screen's own stage, which is the honest guess. */
  const current = (job?.stage ? railLabelFor(job.stage) : stage) as WorkshopStage
  const n = WORKSHOP_STAGES.indexOf(current) + 1
  const total = WORKSHOP_STAGES.length
  const caption = rtl ? `${n} ${t('of')} ${total} · ${n} of ${total}` : `${n} of ${total}`
  useMobileAppBar({ title: t(title), caption })

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {isMobile ? <StageProgressBar current={n} total={total} className="px-0 py-0" /> : null}
      <PageHeader
        title={dual ? biLabelBoth(title, rtl, ar) : title}
        titleEn={dual ? undefined : titleEn}
        subtitle={subtitle ? <>{subtitle}</> : undefined}
        compact={isMobile}
        breadcrumb={isMobile ? undefined : (breadcrumb ?? stageCrumbs(title, job))}
      >
        {meta}
      </PageHeader>
      {job ? <JobIdentity job={job} screenStage={stage} showPlate={showPlate} /> : null}
      {isMobile ? null : (rail ?? <WorkflowStepper current={current} />)}
    </div>
  )
}

/** One row of an overflow menu — a full-width control the `PageHeader`'s
 *  "More actions" popover lists. `destructive` draws it orange (the palette's
 *  warning colour; there is no red). */
export function MenuAction({
  icon,
  label,
  onClick,
  destructive,
  disabled,
}: {
  icon: string
  /** English source string. */
  label: string
  onClick: () => void
  destructive?: boolean
  disabled?: boolean
}) {
  const { t } = usePreferences()
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded border-none bg-transparent px-2.5 text-start font-action text-[13px]',
        'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue disabled:cursor-not-allowed disabled:opacity-50',
        destructive
          ? 'text-salis-orange hover:bg-salis-orange/[.08]'
          : 'text-heading hover:bg-salis-blue/[.06] hover:text-salis-blue'
      )}
    >
      <Icon name={icon} size={15} />
      {t(label)}
    </button>
  )
}

/** The stage's action row: secondary actions inline, and the one orange
 *  primary — on a phone in the fixed `BottomActionBar` (52 px), on a desk at
 *  the row's end. A tablet screen sizes its own buttons to the 64 px floor
 *  size (MASTER §11) through their `className`. */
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

/** A stage panel: raised card, radius 12, a blue icon and a bilingual h2 —
 *  Arabic primary, English under it (MASTER §3: every Arabic heading carries
 *  its English). `tint` is the attention or AI card; `action` sits at the
 *  heading's end (a count badge, a link). */
export function StagePanel({
  icon,
  title,
  titleAr,
  action,
  tint,
  dual,
  children,
  className,
  ...rest
}: {
  icon: string
  /** English source string; the Arabic is `t(title)` unless `titleAr` names it. */
  title: string
  titleAr?: string
  action?: ReactNode
  tint?: 'blue' | 'orange'
  /** Draw the heading as the boards do, both languages on one line at the
   *  board's size. A screen opts in once its board is ported, as with
   *  `StageHeader`. */
  dual?: boolean
  children: ReactNode
  className?: string
  id?: string
  'data-testid'?: string
}) {
  const isMobile = useIsMobile()
  return (
    <Card tint={tint} className={cn('flex min-w-0 flex-col gap-4 p-5 desktop:p-6', className)} {...rest}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 flex min-w-0 items-center gap-2 font-display text-base text-heading desktop:text-lg">
          <Icon name={icon} size={18} className="flex-shrink-0 text-link" />
          {dual ? (
            <BiLabel label={title} inline size={isMobile ? 'md' : 'lg'} className="min-w-0 flex-wrap" />
          ) : (
            <Bilingual en={title} ar={titleAr} />
          )}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

/** The «n left» badge on a checklist section: orange while work remains,
 *  blue once the section is complete. Text carries the meaning, not colour. */
export function ItemsLeftBadge({ left }: { left: number }) {
  const { t } = usePreferences()
  return left > 0 ? (
    <StatusChip tone="attention">
      <span dir="ltr" className="font-mono">{left}</span> {t('left')}
    </StatusChip>
  ) : (
    <StatusChip tone="done">{t('Complete')}</StatusChip>
  )
}

/** One read-only label/value pair on a stage screen. `autoFilled` is the
 *  blue-tint treatment of a value the system filled in — a VIN decode — so the
 *  advisor can tell it from what was typed (MASTER §5 "Forms"); `hint` says
 *  where it came from. `code` pins a Latin value LTR in mono. */
export function InfoField({
  label,
  value,
  code,
  autoFilled,
  hint,
  redacted,
}: {
  /** Already translated, or a `BiLabel`. */
  label: ReactNode
  value: ReactNode
  code?: boolean
  autoFilled?: boolean
  /** Already translated. */
  hint?: string
  redacted?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-semibold text-heading">{label}</span>
      <span
        dir={code ? 'ltr' : undefined}
        title={redacted ? t('Hidden for your role') : undefined}
        className={cn(
          'flex min-h-11 items-center rounded-md border px-3 text-sm',
          code ? 'font-mono font-semibold' : '',
          autoFilled ? 'border-blue-tint-border bg-blue-tint text-blue-ink' : 'border-border bg-inset text-heading',
        )}
      >
        {redacted ? '—' : value}
      </span>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  )
}
