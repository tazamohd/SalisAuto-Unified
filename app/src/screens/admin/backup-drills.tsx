import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { BackupDrillInput, BackupDrills, BackupDrillView } from '@/data/repository'

/** The restore-drill panel both backup screens render (BLK-013, pack AH1).
 *
 *  Presentational only: each screen reads `GET /backup/drills` itself and hands
 *  the result in, so the registry sees each screen's own read. What this shows
 *  is the one backup fact the system can honestly hold — `docs/BACKUP_RESTORE.md`
 *  §4 step 9, "Record the date, the operator, the dump identifier, the elapsed
 *  time and the outcome" — and, when none is recorded, the release blocker it
 *  is. Backup schedules, sizes and destinations are named as absent: backups run
 *  on the hosting platform, outside this system, and nothing here reads them. */

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return minutes > 0 ? `${minutes}m ${rest}s` : `${rest}s`
}

export function BlockerBanner({ drills }: { drills: BackupDrills }) {
  const { t, language } = usePreferences()
  if (!drills.releaseBlocker) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-border bg-tint-blue px-4 py-3">
        <Icon name="ShieldCheck" size={18} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <p className="m-0 text-[13px] text-heading">
          {t('A passing restore drill is on record.')}{' '}
          <span className="text-muted" dir="ltr">
            {drills.lastPass ? formatDate(drills.lastPass.drilledAt, language) : ''}
          </span>
        </p>
      </div>
    )
  }
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-salis-orange bg-tint-orange px-4 py-3">
      <Icon name="AlertTriangle" size={18} className="mt-0.5 flex-shrink-0 text-salis-orange" />
      <div className="min-w-0 text-[13px]">
        <p className="m-0 font-semibold text-heading">
          {drills.drills.length === 0
            ? t('No drill recorded — release blocker')
            : t('No passing drill recorded — release blocker')}
        </p>
        <p className="m-0 mt-0.5 text-muted">
          {t('A backup is not verified until a restore succeeds. Record the result of a restore drill to clear this.')}
        </p>
      </div>
    </div>
  )
}

export function UntrackedNote() {
  const { t } = usePreferences()
  return (
    <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
      <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      {t('Backup schedules, sizes and storage destinations are not shown: backups run on the hosting platform, outside this system, and nothing here can read them.')}
    </p>
  )
}

export function DrillList({ drills }: { drills: readonly BackupDrillView[] }) {
  const { t, language } = usePreferences()
  if (drills.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          icon="Database"
          title={t('No restore drill recorded')}
          description={t('Recorded drills appear here with their date, operator, backup, duration and outcome.')}
        />
      </Card>
    )
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {drills.map((drill) => (
        <li key={drill.id}>
          <Card className="flex flex-col gap-1.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
                {drill.backupLabel}
              </span>
              {drill.outcome === 'pass' ? (
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                  {t('Pass')}
                </Badge>
              ) : (
                <Badge background="var(--tint-orange)" color="var(--salis-orange)">
                  {t('Fail')}
                </Badge>
              )}
            </div>
            <p className="m-0 text-[12.5px] text-muted">
              <span dir="ltr">{formatDate(drill.drilledAt, language, DATE_TIME)}</span>
              {' · '}
              {drill.performedByName ?? drill.performedBy}
            </p>
            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-3">
              <div>
                <dt className="text-muted">{t('Restore target')}</dt>
                <dd className="m-0 text-body">{drill.restoreTarget}</dd>
              </div>
              <div>
                <dt className="text-muted">{t('Duration')}</dt>
                <dd className="m-0 font-mono text-body" dir="ltr">
                  {formatDuration(drill.durationSeconds)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t('Rows verified')}</dt>
                <dd className="m-0 font-mono text-body" dir="ltr">
                  {drill.rowsVerified.toLocaleString('en-US')}
                </dd>
              </div>
            </dl>
            {drill.notes ? <p className="m-0 text-[12.5px] text-body">{drill.notes}</p> : null}
          </Card>
        </li>
      ))}
    </ul>
  )
}

/** Record a drill. The performer is never a field: the server stamps the
 *  caller. */
export function RecordDrillForm({
  onSubmit,
  submitting,
  error,
}: {
  onSubmit: (input: BackupDrillInput) => void
  submitting: boolean
  error: string | null
}) {
  const { t } = usePreferences()
  const [drilledAt, setDrilledAt] = useState('')
  const [backupLabel, setBackupLabel] = useState('')
  const [restoreTarget, setRestoreTarget] = useState('')
  const [minutes, setMinutes] = useState('')
  const [rowsVerified, setRowsVerified] = useState('')
  const [outcome, setOutcome] = useState<'pass' | 'fail'>('pass')
  const [notes, setNotes] = useState('')

  const valid =
    drilledAt !== '' &&
    backupLabel.trim() !== '' &&
    restoreTarget.trim() !== '' &&
    /^\d+$/.test(minutes) &&
    /^\d+$/.test(rowsVerified)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid) return
    onSubmit({
      drilledAt: new Date(drilledAt).toISOString(),
      backupLabel: backupLabel.trim(),
      restoreTarget: restoreTarget.trim(),
      durationSeconds: Number(minutes) * 60,
      rowsVerified: Number(rowsVerified),
      outcome,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    })
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <p className="m-0 font-display text-sm font-bold text-heading">{t('Record a restore drill')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            type="datetime-local"
            value={drilledAt}
            onChange={(e) => setDrilledAt(e.target.value)}
            aria-label={t('When the drill ran')}
          />
          <Input
            value={backupLabel}
            onChange={(e) => setBackupLabel(e.target.value)}
            placeholder={t('Backup identifier')}
            aria-label={t('Backup identifier')}
          />
          <Input
            value={restoreTarget}
            onChange={(e) => setRestoreTarget(e.target.value)}
            placeholder={t('Restore target')}
            aria-label={t('Restore target')}
          />
          <Input
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder={t('Duration in minutes')}
            aria-label={t('Duration in minutes')}
          />
          <Input
            inputMode="numeric"
            value={rowsVerified}
            onChange={(e) => setRowsVerified(e.target.value)}
            placeholder={t('Rows verified')}
            aria-label={t('Rows verified')}
          />
          <Select
            size="md"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value === 'fail' ? 'fail' : 'pass')}
            aria-label={t('Outcome')}
          >
            <option value="pass">{t('Pass')}</option>
            <option value="fail">{t('Fail')}</option>
          </Select>
        </div>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder={t('Notes')}
          aria-label={t('Notes')}
        />
        {error ? (
          <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" disabled={!valid || submitting}>
            <Icon name="Plus" size={15} />
            {t('Record drill')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** The whole panel's non-data states, shared so both screens say the same. */
export function DrillStates({
  live,
  isLoading,
  error,
  onRetry,
}: {
  live: boolean
  isLoading: boolean
  error: { message?: string; status?: number } | null
  onRetry: () => void
}) {
  const { t } = usePreferences()
  if (!live) {
    return (
      <Card className="p-4">
        <p className="m-0 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
          <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
          {t('Restore-drill results are read live, and this build has no API connected:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-body">
            backup/drills
          </span>
        </p>
      </Card>
    )
  }
  if (isLoading) return <Loading />
  if (error) {
    return (
      <Card className="p-6">
        <ErrorState
          description={
            error.status === 403
              ? t('Restore-drill results are visible to the owner only.')
              : error.message
          }
          onRetry={onRetry}
        />
      </Card>
    )
  }
  return null
}
