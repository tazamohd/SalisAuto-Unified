import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { backupsApi, type BackupStatus } from '@/data/repository'
import { AdminPage, LiveOnlyNotice, errorMessage } from './admin-shared'
import { BackupStatusCard, RunLine } from './backup-shared'

/** Data Backup — the recorded backup and restore-drill history (BLK-013 wave
 *  2, pack AH).
 *
 *  Was an honest GAP (a fixture history, `BK-0048 · 4.2 GB · AWS S3`). A real
 *  answer needed a backup subsystem outside the database, and that is still
 *  where backups happen — `docs/BACKUP_RESTORE.md`: "Backup automation — not
 *  present in this repository; assumed to be platform-side". What changed is
 *  that there is now somewhere for it to report to: ops tooling records each
 *  backup and each restore drill in `backup_runs`
 *  (`server/scripts/record-backup-run.ts`), and this lists exactly those —
 *  the newest fifty, each with its dump identifier, duration, size, operator
 *  and outcome. With nothing recorded it says so. A failed run is shown as
 *  failed; nothing here is a run this screen made up. */
export function DataBackup() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const status = useQuery<BackupStatus>({
    queryKey: ['system', 'backups'],
    queryFn: () => backupsApi!.status(),
    enabled: backupsApi !== null,
  })

  let body
  if (backupsApi === null) {
    body = <LiveOnlyNotice icon="Database" title={t('Backup history needs the live API')} source="GET /system/backups" />
  } else if (status.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading backup history…')} /></Card>
  } else if (status.error || !status.data) {
    body = <Card className="p-6"><ErrorState title={t('Could not read backup history')} description={errorMessage(status.error)} onRetry={() => void status.refetch()} /></Card>
  } else {
    const { runs } = status.data
    body = (
      <>
        <BackupStatusCard status={status.data} />
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
            <Icon name="History" size={16} className="text-salis-blue" /> {t('Recorded runs')}
          </h2>
          {runs.length === 0 ? (
            <EmptyState icon="Database" title={t('No backup or restore drill has been recorded')} description={t('When the operators’ tooling records a run, it appears here with its dump, duration and outcome.')} />
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {runs.map((run) => (
                <RunLine key={run.id} run={run} />
              ))}
            </ul>
          )}
        </Card>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Database" title={t('Data Backup')} subtitle={t('Recorded backups and restore drills')}>
      {body}
    </AdminPage>
  )
}
