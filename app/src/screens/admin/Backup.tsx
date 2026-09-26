import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { backupsApi, dataTransfer, type BackupStatus } from '@/data/repository'
import { AdminPage, LiveOnlyNotice, errorMessage } from './admin-shared'
import { BackupStatusCard, ExportCard } from './backup-shared'

/** Backup & Export (BLK-013 wave 2, pack AH).
 *
 *  Was MOCK_ONLY (a literal backup history, export buttons that only fired a
 *  toast), then an honest GAP. Two real things now:
 *
 *  - **Backup status** from `GET /system/backups`: that no backup is taken by
 *    this application (the automation is platform-side, per
 *    `docs/BACKUP_RESTORE.md`), the last backup and restore drill ops tooling
 *    recorded, and the retention period as the open decision D-160. With
 *    nothing recorded it says "None recorded" — never a plausible history.
 *  - **Exports**: the audited `GET /{collection}/export` CSV that already
 *    existed, one button per collection, shown only where the role holds that
 *    collection's export grant. Each download is written to the audit log by
 *    the server.
 *
 *  The full run history is on Data Backup. */
export function Backup() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const status = useQuery<BackupStatus>({
    queryKey: ['system', 'backups'],
    queryFn: () => backupsApi!.status(),
    enabled: backupsApi !== null,
  })

  let statusBody
  if (backupsApi === null) {
    statusBody = <LiveOnlyNotice icon="Database" title={t('Backup status needs the live API')} source="GET /system/backups" />
  } else if (status.isLoading) {
    statusBody = <Card className="p-6"><Loading label={t('Reading backup status…')} /></Card>
  } else if (status.error || !status.data) {
    statusBody = <Card className="p-6"><ErrorState title={t('Could not read backup status')} description={errorMessage(status.error)} onRetry={() => void status.refetch()} /></Card>
  } else {
    statusBody = (
      <>
        <BackupStatusCard status={status.data} />
        <Link to="/data-backup" className="self-start text-[13px] font-semibold text-salis-blue hover:underline">
          {t('See every recorded run')}
        </Link>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Database" title={t('Backup & Export')} subtitle={t('Backup status and data exports')} maxWidth="max-w-[860px]">
      {statusBody}
      {dataTransfer !== null ? <ExportCard /> : null}
    </AdminPage>
  )
}
