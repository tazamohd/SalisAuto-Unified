import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { backupDrillsApi, type BackupDrillInput, type BackupDrills } from '@/data/repository'
import { BlockerBanner, DrillList, DrillStates, RecordDrillForm, UntrackedNote } from './backup-drills'
import { refusalText } from '@/lib/refusal-text'

/** Data Backup (BLK-013, pack AH1) — the feature-map screen beside `Backup.tsx`
 *  (registry entry `Data-Backup`), serving the same real source.
 *
 *  Its backup log (`BK-0048`, `4.2 GB`, `AWS S3`, "18 min") was hardcoded and
 *  then an honest gap. A real schedule, destination and retention policy still
 *  live outside this application — backups are platform-side — so none is
 *  shown. What is shown is what `docs/BACKUP_RESTORE.md` §4 makes the
 *  deliverable: recorded restore drills (`GET /backup/drills`), with the release
 *  blocker named when none has passed, and a form to record one
 *  (`POST /backup/drills`). The tenant's own owner only (`SCREEN_ROLES`; the server
 *  refuses every other role, the platform operator included). */
export function DataBackup() {
  const { t, rtl } = usePreferences()
  /* Action-level RBAC (S3-3): `POST /backup/drills` requires `superadmin:c`
   * (and the owner role, which `SCREEN_ROLES` already narrows this screen to).
   * The record form is hidden, not disabled, from a role without the grant. */
  const { can } = useSession()
  const mayRecord = can('superadmin', 'c')
  const isMobile = useIsMobile()
  const queryClient = useQueryClient()
  const drills = useQuery<BackupDrills>({
    queryKey: ['backup', 'drills'],
    queryFn: () => backupDrillsApi!.list(),
    enabled: backupDrillsApi !== null,
  })
  const record = useMutation({
    mutationFn: (input: BackupDrillInput) => backupDrillsApi!.record(input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['backup', 'drills'] }),
  })

  const body = drills.data ? (
    <>
      <BlockerBanner drills={drills.data} />
      {/* No drill on record is this screen's empty state, said here rather
        * than left to the list: the blocker above says why it matters, this
        * says what fills the list. */}
      {drills.data.drills.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="Database"
            title="No restore drill recorded"
            description="Recorded drills appear here with their date, operator, backup, duration and outcome."
          />
        </Card>
      ) : (
        <DrillList drills={drills.data.drills} />
      )}
      {mayRecord ? (
        <RecordDrillForm
          onSubmit={(input) => record.mutate(input)}
          submitting={record.isPending}
          error={record.error ? refusalText(record.error, t, rtl) : null}
        />
      ) : null}
    </>
  ) : (
    <DrillStates
      live={backupDrillsApi !== null}
      isLoading={drills.isLoading}
      error={drills.isError ? (drills.error as { message?: string; status?: number }) : null}
      onRetry={() => void drills.refetch()}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Database" title={t('Data Backup')} subtitle={t('Restore-drill results')} />
        <UntrackedNote />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Database" title={t('Data Backup')} subtitle={t('Restore-drill results')} />
      <UntrackedNote />
      {body}
    </div>
  )
}
