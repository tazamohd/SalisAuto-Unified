import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { EntityHistory, RepositoryError } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'

/** The panels of `WorkshopQC`, split out so the screen stays under the
 *  thousand-line ratchet with both compositions in it — the same split
 *  `JobCardDetail` and `Inspection` made. Everything here is presentational:
 *  the screen owns the state, the reads and both stage moves. */

/** One QC point as the screen holds it: the key the server records, and the
 *  label in the reader's language. */
export interface QcPoint {
  key: string
  label: string
}

export type TechnicianRow = RowOf<'technicians'> & { _id?: string }

export interface ChecklistProps {
  points: readonly QcPoint[]
  checked: Readonly<Record<string, boolean>>
  toggle: (key: string) => void
  done: number
  /** False for a role or a stage that cannot record a QC attempt. */
  editable: boolean
}

/* ---------------------------------------------------------------- checklist */

/** The tick box the boards draw at 22px, as a real checkbox: the input is
 *  visually hidden and this box wears its state and its focus ring. */
function TickBox({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md transition-colors duration-150',
        'peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card',
        on
          ? 'border border-salis-blue bg-salis-blue text-white'
          : 'border-[1.5px] border-border-strong bg-card text-transparent'
      )}
    >
      <Icon name="Check" size={14} strokeWidth={3} />
    </span>
  )
}

/** `QualityCheck.dc.html`'s checklist card: the count, the bar, and one row
 *  per point with its Done / Pending chip. */
export function ChecklistPanel({ points, checked, toggle, done, editable }: ChecklistProps) {
  const { t } = usePreferences()
  const total = points.length
  const percent = total ? Math.round((done / total) * 100) : 0

  return (
    <Card className="flex min-w-0 flex-[999_1_560px] flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 font-display text-title-md text-heading">{t('Checklist')}</h2>
        <Count done={done} total={total} />
      </div>
      <div
        role="progressbar"
        aria-label={t('QC progress')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 overflow-hidden rounded-full bg-chip"
      >
        <div className="h-full rounded-full bg-salis-blue" style={{ width: `${percent}%` }} />
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {points.map((point) => {
          const on = Boolean(checked[point.key])
          return (
            <li key={point.key}>
              <label
                className={cn(
                  'flex min-h-14 items-center gap-4 rounded-lg border border-border px-4 py-2',
                  editable ? 'cursor-pointer' : 'cursor-not-allowed opacity-70',
                  on ? 'bg-page' : 'bg-card'
                )}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!editable}
                  onChange={() => toggle(point.key)}
                  className="peer sr-only"
                />
                <TickBox on={on} />
                <span className="min-w-0 flex-1 text-copy font-semibold text-heading">{point.label}</span>
                <span
                  className={cn(
                    'inline-flex h-7 flex-shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-caption font-semibold',
                    on ? 'bg-blue-tint text-salis-blue-ink' : 'bg-chip text-body'
                  )}
                >
                  <Icon name={on ? 'Check' : 'Clock'} size={12} />
                  {t(on ? 'Done' : 'Pending')}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** `QualityCheck.Mobile.dc.html`'s rows: taller, no chip, the tint carries
 *  the state beside the tick. */
export function MobileChecklist({ points, checked, toggle, editable }: ChecklistProps) {
  return (
    <>
      {points.map((point) => {
        const on = Boolean(checked[point.key])
        return (
          <label
            key={point.key}
            className={cn(
              'flex min-h-[60px] items-center gap-3.5 rounded-xl border border-border px-3.5 py-2',
              editable ? 'cursor-pointer' : 'cursor-not-allowed opacity-70',
              on ? 'bg-blue-tint' : 'bg-card'
            )}
          >
            <input
              type="checkbox"
              checked={on}
              disabled={!editable}
              onChange={() => toggle(point.key)}
              className="peer sr-only"
            />
            <TickBox on={on} />
            <span className="min-w-0 flex-1 text-copy font-semibold text-heading">{point.label}</span>
          </label>
        )
      })}
    </>
  )
}

export function Count({ done, total }: { done: number; total: number }) {
  return (
    <span dir="ltr" className="font-mono text-label font-semibold text-salis-blue-ink">
      {done} / {total}
    </span>
  )
}

/* -------------------------------------------------------------------- notes */

/** The boards' notes box. It is the QC attempt's own `notes`: sent with a
 *  pass, and required as the reason on a return — the server refuses a return
 *  without one. */
export function NotesField({
  value,
  onChange,
  disabled,
  rows,
}: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
  rows: number
}) {
  const { t } = usePreferences()
  return (
    <label className="flex flex-col gap-1.5 text-label font-semibold text-heading">
      {t('Notes')}
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={2000}
        rows={rows}
        disabled={disabled}
      />
      <span className="text-caption font-normal text-muted">{t('Required to return the car to repair.')}</span>
    </label>
  )
}

/** The board's verdict chip: blue when every point is ticked, orange while
 *  any is open. Icon and words, never the colour alone. */
export function ReadinessChip({ complete }: { complete: boolean }) {
  const { t } = usePreferences()
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center gap-1.5 self-start rounded-full px-3 text-caption font-semibold',
        complete ? 'bg-salis-blue text-white' : 'bg-orange-tint text-salis-orange-ink'
      )}
    >
      <Icon name={complete ? 'CheckCircle' : 'AlertTriangle'} size={13} />
      {t(complete ? 'Ready for delivery' : 'Items remaining')}
    </span>
  )
}

/* -------------------------------------------- what the boards do not draw */

/** The role proxy for segregation of duties. The server's own check is the
 *  real control (`requireSodClear` on the move into delivery); this warns
 *  ahead of it. */
export function SodNotice() {
  const { t } = usePreferences()
  return (
    <Card className="flex items-start gap-3 border-salis-orange/40 p-4">
      <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
        <Icon name="AlertTriangle" size={18} />
      </span>
      <div>
        <p className="font-action text-sm font-semibold text-heading">{t('Segregation of duties')}</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {t('The technician who performed the repair cannot pass its quality check.')}{' '}
          {t('Ask a QC inspector or the branch manager to sign off.')}
        </p>
      </div>
    </Card>
  )
}

/** The server-computed audit trail, with any duty conflict named per row. */
export function AuditTrailPanel({
  trail,
}: {
  trail: { isLoading: boolean; isError: boolean; error: RepositoryError | null; data: EntityHistory | undefined }
}) {
  const { t } = usePreferences()
  const conflictActorIds = new Set((trail.data?.sodConflicts ?? []).map((c) => c.actorId))

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-2.5 border-0 border-b border-solid border-border p-3.5">
        <Icon name="History" size={16} className="flex-shrink-0 text-salis-blue" />
        <div className="min-w-0">
          <p className="font-action text-sm font-semibold text-heading">{t('Audit trail')}</p>
          <p className="mt-0.5 text-[12px] text-muted">
            {t('Who did what on this job card, and any duties held by one person.')}
          </p>
        </div>
      </div>
      {trail.isLoading ? (
        <div className="p-4">
          <Loading inline label="Loading trail..." />
        </div>
      ) : trail.isError ? (
        <div className="p-4">
          <EmptyState icon="ShieldAlert" title={t("Couldn't load the audit trail")} description={trail.error?.message} />
        </div>
      ) : (
        <>
          {conflictActorIds.size > 0 ? (
            <div
              role="note"
              className="flex items-start gap-2.5 border-0 border-b border-solid border-border bg-salis-orange/[.07] p-3.5"
            >
              <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-salis-orange-ink">{t('Segregation-of-duties conflict')}</p>
                {trail.data?.sodConflicts.map((c) => (
                  <p key={`${c.a}-${c.b}`} className="mt-0.5 text-[11.5px] text-body">
                    {t(c.a)} + {t(c.b)} — {c.risk}
                  </p>
                ))}
              </div>
            </div>
          ) : null}
          {trail.data?.entries.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {trail.data.entries.map((entry, index) => {
                const conflicted = entry.actorId != null && conflictActorIds.has(entry.actorId)
                return (
                  <li
                    key={entry.id}
                    className={cn(
                      'flex items-start gap-3 p-3.5',
                      index ? 'border-0 border-t border-solid border-border' : '',
                      conflicted ? 'bg-salis-orange/[.06]' : ''
                    )}
                  >
                    <Icon
                      name={conflicted ? 'AlertTriangle' : 'CircleDot'}
                      size={14}
                      className={cn('mt-0.5 flex-shrink-0', conflicted ? 'text-salis-orange-ink' : 'text-muted')}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-heading">
                        {t(entry.action)}
                        {entry.activities.length ? (
                          <span className="ms-1.5 font-normal text-muted">
                            · {entry.activities.map((a) => t(a)).join(', ')}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {entry.actorRole || t('unknown role')}
                        {entry.at ? ` · ${t(entry.at)}` : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="p-4">
              <EmptyState icon="History" title={t('No trail entries recorded yet.')} />
            </div>
          )}
        </>
      )}
    </Card>
  )
}

/** Who the card is assigned to — the person whose work is being checked. */
export function TechnicianPanel({ technician }: { technician: TechnicianRow | undefined }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Assigned Technician')}</h2>
      {technician ? (
        <div className="flex items-center gap-2.5">
          <Avatar name={technician.name} size={36} />
          <div>
            <p className="text-[13px] font-semibold text-heading">{technician.name}</p>
            {technician.specialty ? <p className="mt-0.5 text-[11px] text-muted">{technician.specialty}</p> : null}
          </div>
        </div>
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('No technician assigned yet')}</p>
      )}
    </Card>
  )
}
