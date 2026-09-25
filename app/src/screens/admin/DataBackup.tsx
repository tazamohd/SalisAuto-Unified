import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Data Backup (BLK-004) — a separate screen from `Backup.tsx` (same
 *  registry entry it once was, `Data-Backup`), but the same underlying gap:
 *  the backup history (`BK-0048`, `4.2 GB`, `AWS S3`, "18 min", ...) was
 *  hardcoded fixture data with no collection behind it anywhere.
 *
 *  Unlike a workshop record, a real answer here is not a data-modeling
 *  decision this codebase can make on its own: it needs an actual backup
 *  subsystem — a schedule, a storage destination and credentials, a
 *  retention policy — that exists outside the application database and
 *  hasn't been built. Rather than invent a plausible-looking backup log,
 *  this is an honest GAP state, the same pattern `Backup.tsx` already
 *  uses. */
export function DataBackup() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = (
    <Card className="p-4">
      <EmptyState
        icon="Database"
        title={t('Backup history has no data source yet')}
        description={t(
          'Scheduled backups and restore points have no collection this API serves. Nothing is shown here rather than invented backup history.',
        )}
      />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">backups</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Database" title={t('Data Backup')} subtitle={t('Backup management')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Database" title={t('Data Backup')} subtitle={t('Backup schedules and restore points')} />
      {gap}
    </div>
  )
}
