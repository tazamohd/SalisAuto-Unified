import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { railLabelFor, type JobStage } from './stages'
import { StageCardPicker } from './StageCardPicker'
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

  /* Opened from the sidebar's job-journey link with no `?id=` (audit H9).
   * This used to be a line pointing at the floor board — and, on a tenant
   * with no cards at all, fell through to "Job card not found" below, a dead
   * end for a record nobody had asked for. The picker lists the open cards
   * right here and offers the new-card form, so the bare entry is a start,
   * not a wall. Checked before `!stage.job`: with no id requested, "not
   * found" would be a claim about a request that was never made. */
  if (!stage.chosen) {
    return (
      <Card role="status" className="flex flex-wrap items-start gap-3 border-salis-orange/40 p-4">
        <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
          <Icon name="ClipboardList" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-action text-sm font-semibold text-heading">{t('No job card chosen')}</p>
          <p className="mt-0.5 text-[13px] text-muted">
            {stage.job
              ? t('This shows the first job card for reference. Open a card from the floor board to work on it.')
              : t('Pick the job card to work on, or open a new one.')}
          </p>
          <StageCardPicker />
          <span className="mt-1.5 flex flex-wrap items-center gap-3">
            <Link to="/job-cards" className="font-action text-[13px] font-medium text-salis-blue">
              {t('Open job cards')}
            </Link>
            <Link to="/floor-board" className="font-action text-[13px] font-medium text-salis-blue">
              {t('Open the floor board')}
            </Link>
          </span>
        </div>
      </Card>
    )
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

  if (!stage.mayAdvance) {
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
 *  holds the grant, and nothing is already in flight. */
export function stageBusy(stage: JobStageValue): boolean {
  return !stage.job || !stage.mayAdvance || stage.status === 'saving'
}

/** Why a future-stage action is withheld (audit H9): the card has not reached
 *  the stage the button belongs to, and the line says where it actually is —
 *  the same sentence-plus-chip `WorkshopQC` draws for its verdict. Renders
 *  nothing when `notReached` is null, so a screen can pass
 *  `stageNotReached(job, 'delivery')` straight in. */
export function StageGateNote({ notReached }: { notReached: JobStage | null }) {
  const { t } = usePreferences()
  if (!notReached) return null
  return (
    <p role="status" className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
      {t('This job card has not reached this stage yet, so this action waits.')}{' '}
      <StatusChip tone="neutral">
        {t('Job card at')}: {t(railLabelFor(notReached))}
      </StatusChip>
    </p>
  )
}
