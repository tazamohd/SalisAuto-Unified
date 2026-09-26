import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useSession } from '@/providers/SessionProvider'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { dataTransfer, type BackupRunRow, type BackupStatus } from '@/data/repository'
import { Pill } from '../compliance/shared'
import { Instant, errorMessage, formatBytes, formatDuration, saveBlob } from './admin-shared'

/* Pieces Backup and Data Backup share (BLK-013 wave 2, pack AH). Both read
 * `GET /system/backups` in their own body. Nothing in this application takes
 * a backup; the endpoint reports that, plus the runs and restore drills ops
 * tooling has recorded (`server/scripts/record-backup-run.ts`). The screens
 * show exactly that — including "nothing recorded" — never a run of their own
 * invention. */

/** The honest status: where automation lives, the last recorded successful
 *  backup and restore drill, and the open retention decision. */
export function BackupStatusCard({ status }: { status: BackupStatus }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
        <Icon name="HardDrive" size={16} className="text-salis-blue" /> {t('Backup status')}
      </h2>
      <dl className="m-0 grid gap-3 text-[13px] sm:grid-cols-2">
        <div>
          <dt className="text-[12px] text-muted">{t('Last successful backup')}</dt>
          <dd className="m-0">{status.lastSuccessfulBackupAt ? <Instant value={status.lastSuccessfulBackupAt} /> : <span className="font-medium text-salis-orange">{t('None recorded')}</span>}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted">{t('Last successful restore drill')}</dt>
          <dd className="m-0">{status.lastSuccessfulRestoreDrillAt ? <Instant value={status.lastSuccessfulRestoreDrillAt} /> : <span className="font-medium text-salis-orange">{t('None recorded')}</span>}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted">{t('Recorded runs')}</dt>
          <dd className="m-0 text-heading">
            {status.counts.backups} {t('backups')} · {status.counts.restoreDrills} {t('restore drills')} · {status.counts.failed} {t('failed')}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted">{t('Retention period')}</dt>
          <dd className="m-0 text-heading">
            {t('Not decided')} <span dir="ltr" translate="no" className="font-mono text-muted">({status.retention.decision})</span>
          </dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-inset px-4 py-3 text-[12.5px] text-body">
        <p className="m-0 flex items-center gap-2 font-semibold text-heading">
          <Icon name="Info" size={14} className="text-salis-blue" /> {t('Backups are taken outside this application')}
        </p>
        <p className="m-0">{t('No backup is scheduled or taken by this system. The operators’ tooling records each backup and restore drill here, following the procedure in')} <span dir="ltr" translate="no" className="font-mono">{status.automation.procedure}</span>.</p>
        <p className="m-0">{t('A backup is not verified until a restore succeeds, so the restore drill is shown beside it.')}</p>
      </div>
    </Card>
  )
}

export function RunKind({ run }: { run: BackupRunRow }) {
  const { t } = usePreferences()
  return <>{run.kind === 'backup' ? t('Backup') : t('Restore drill')}</>
}

export function RunOutcome({ run }: { run: BackupRunRow }) {
  const { t } = usePreferences()
  return run.outcome === 'succeeded' ? <Pill tone="blue">{t('Succeeded')}</Pill> : <Pill tone="orange">{t('Failed')}</Pill>
}

export function RunLine({ run }: { run: BackupRunRow }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-[12.5px]" data-run={run.id}>
      <div className="flex min-w-0 flex-col">
        <span className="font-semibold text-heading">
          <RunKind run={run} /> · <Instant value={run.completedAt} />
        </span>
        <span dir="ltr" className="truncate font-mono text-[11.5px] text-muted">{run.dumpIdentifier}</span>
        {run.notes ? <span className="text-muted">{run.notes}</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-muted">
        <span dir="ltr">{formatDuration(run.durationSeconds)}</span>
        <span dir="ltr">{formatBytes(run.sizeBytes)}</span>
        <span>{run.operator}</span>
        <RunOutcome run={run} />
      </div>
    </li>
  )
}

/** The collections an organization most often wants a copy of, with the
 *  module whose export grant (`x`) the API checks for each. */
const EXPORTS = [
  { path: 'customers', module: 'customers', label: 'Customers', file: 'customers' },
  { path: 'vehicles', module: 'vehicles', label: 'Vehicles', file: 'vehicles' },
  { path: 'jobs', module: 'jobcards', label: 'Job Cards', file: 'job-cards' },
  { path: 'invoices', module: 'invoices', label: 'Invoices', file: 'invoices' },
  { path: 'inventory', module: 'inventory', label: 'Inventory', file: 'inventory' },
] as const

/** One button per collection the role may export; each is the audited
 *  `GET /{collection}/export` CSV. */
export function ExportCard() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const allowed = EXPORTS.filter((e) => can(e.module, 'x'))

  const run = async (entry: (typeof EXPORTS)[number]) => {
    if (!dataTransfer) return
    setBusy(entry.path)
    try {
      const blob = await dataTransfer.exportCsv(entry.path)
      saveBlob(blob, `${entry.file}-${new Date().toISOString().slice(0, 10)}.csv`)
      toast.show({ title: t('Export downloaded'), description: t(entry.label) })
    } catch (cause) {
      toast.show({ title: t('Could not export'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
        <Icon name="Download" size={16} className="text-salis-blue" /> {t('Export data')}
      </h2>
      {allowed.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('Your role holds no export permission on these collections.')}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {allowed.map((entry) => (
            <Button key={entry.path} variant="outline" size="sm" disabled={busy !== null} onClick={() => void run(entry)}>
              {busy === entry.path ? <Loading inline label={t('Exporting…')} /> : <><Icon name="FileDown" size={14} /> {t(entry.label)}</>}
            </Button>
          ))}
        </div>
      )}
      <p className="m-0 text-[12px] text-muted">{t('Each export is a CSV of every record your role can see, and is recorded in the audit log.')}</p>
    </Card>
  )
}
