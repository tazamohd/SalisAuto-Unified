import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CancelledNotice } from './JobCancellation'
import { nextStageOf, type JobStage } from './stages'
import type { JobStageValue } from './useJobStage'

/** What a stage screen owes the user between pressing the button and the record
 *  changing: that the record is still loading, that it does not exist, why the
 *  button cannot be pressed, or why the server refused.
 *
 *  It sits *above* the stage's own form rather than replacing it. A checklist
 *  or a line-item table is worth reading while the job card resolves, and
 *  blanking the whole screen behind a spinner to say "loading" costs more than
 *  it tells. Orange, never red — a refusal is a warning in this palette
 *  (README §7). */
export function StageNotice({ stage }: { stage: JobStageValue }) {
  const { t } = usePreferences()

  if (stage.loadError) {
    return <ErrorState description={stage.loadError} onRetry={stage.reload} />
  }

  if (stage.loading) {
    return <Loading inline label="Loading job card..." />
  }

  if (!stage.job) {
    return (
      <Card role="alert" className="flex items-start gap-3 border-salis-orange/40 p-4">
        <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
          <Icon name="FileQuestion" size={18} />
        </span>
        <div>
          <p className="font-action text-sm font-semibold text-heading">
            {t('Job card not found')}
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            {t('It may have been deleted, or the link is out of date.')}
          </p>
        </div>
      </Card>
    )
  }

  if (stage.job.st === 'cancelled') return <CancelledNotice job={stage.job} />

  if (stage.error) {
    return (
      <Card role="alert" className="flex items-start gap-3 border-salis-orange/40 p-4">
        <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
          <Icon name={stage.refused ? 'ShieldAlert' : 'CloudOff'} size={18} />
        </span>
        <div className="min-w-0">
          <p className="font-action text-sm font-semibold text-heading">
            {t(stage.refused ? 'The server refused this' : "Couldn't save this")}
          </p>
          <p className="mt-0.5 text-[13px] text-muted">{stage.error}</p>
          {stage.refused ? null : (
            <button
              type="button"
              onClick={stage.dismissError}
              className="mt-1.5 cursor-pointer border-none bg-transparent p-0 font-action text-[13px] font-medium text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              {t('Dismiss')}
            </button>
          )}
        </div>
      </Card>
    )
  }

  if (!stage.chosen) {
    return (
      <Card role="status" className="flex flex-wrap items-start gap-3 border-salis-orange/40 p-4">
        <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
          <Icon name="ClipboardList" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-action text-sm font-semibold text-heading">{t('No job card chosen')}</p>
          <p className="mt-0.5 text-[13px] text-muted">
            {t('This shows the first job card for reference. Open a card from the floor board to work on it.')}
          </p>
          <Link to="/floor-board" className="mt-1.5 inline-block font-action text-[13px] font-medium text-salis-blue">
            {t('Open the floor board')}
          </Link>
        </div>
      </Card>
    )
  }

  /* `mayAdvance` is the move the card's stage makes next, and this notice is
   * about that move: `workshop-stage-grants.test.tsx` pins it that way per
   * role, both directions. The one case it got wrong is a card with no next
   * move at all - past `delivery`, the rail ends - where `mayAdvance` is false
   * for every role and the notice claimed the reader held no edit grant and
   * had no server. Nothing is pending on such a card; the screens that still
   * have something to save there say so themselves. */
  if (!stage.mayAdvance && nextStageOf(stage.job?.stage) !== undefined) {
    return (
      <ReadOnlyNotice
        message={t(
          "This stage cannot be saved from this build: your role does not hold edit on job cards, or this build is not connected to the workshop's server."
        )}
      />
    )
  }

  return null
}

/** The label a stage button carries while the request is in flight. Saving is a
 *  state the user can see, not a hope. */
export function stageLabel(stage: JobStageValue, idle: string): string {
  return stage.status === 'saving' ? 'Saving...' : idle
}

/** A stage action is offered only when there is a record to act on, the role
 *  holds the grant **for the move this action makes**, and nothing is already
 *  in flight.
 *
 *  `to` is that action's own target. Omitted, it is the move the card's stage
 *  makes next, which is what most primary actions do. `null` is an action that
 *  makes no move at all - the delivery checklist on a card the server has
 *  already closed - and is gated on the record and the build alone.
 *
 *  It is a parameter because the grants differ per target (`a` to approve, `e`
 *  to edit the work, `c` to complete the check-in). One boolean for every
 *  action on a screen offered «Return to Repair» to the QC inspector the
 *  server refuses it to, and withheld it from the technician the server
 *  accepts. */
export function stageBusy(stage: JobStageValue, to?: JobStage | null): boolean {
  if (!stage.job || stage.job.st === 'cancelled' || !stage.ready || stage.status === 'saving') return true
  if (to === null) return false
  return !stage.mayAdvanceTo(to === undefined ? nextStageOf(stage.job.stage) : to)
}
