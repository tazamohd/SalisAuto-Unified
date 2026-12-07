import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { backupDrillsApi, type BackupDrillInput, type BackupDrills } from '@/data/repository'
import { BlockerBanner, DrillList, DrillStates, RecordDrillForm, UntrackedNote } from './backup-drills'
import { refusalText } from '@/lib/refusal-text'

/** Backup & Export (BLK-013, pack AH1).
 *
 *  This screen was MOCK_ONLY (BLK-004) — every backup-history row ("Jul 19,
 *  2026, 3:00 AM — 482 MB", …) was hardcoded — and then an honest gap state.
 *  There is still no backup subsystem in this repository: backup automation is
 *  platform-side (`docs/BACKUP_RESTORE.md` §5), so no schedule, size or
 *  destination is shown, and none is invented.
 *
 *  What it shows now is the one backup fact this system can hold honestly: the
 *  **restore-drill results** §4 requires ("A drill with no recorded result did
 *  not happen"), read from `GET /backup/drills` and recorded through
 *  `POST /backup/drills`. With none on record it says so as the release blocker
 *  it is. The tenant's own owner only: the screen and both endpoints require
 *  the `owner` role on top of the `superadmin` module (`SCREEN_ROLES`), so the
 *  platform operator and the test account are refused too. Data export lives on the Data Import / Export screen, over the
 *  real audited `GET /{collection}/export`. */
export function Backup() {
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

  const states = (
    <DrillStates
      live={backupDrillsApi !== null}
      isLoading={drills.isLoading}
      error={drills.isError ? (drills.error as { message?: string; status?: number }) : null}
      onRetry={() => void drills.refetch()}
    />
  )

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
    states
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Database" title={t('Backup & Export')} subtitle={t('Restore-drill results')} />
        <UntrackedNote />
        {body}
      </div>
    )
  }

  return (
    <div className="flex max-w-[800px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div>
        <h1 className="font-display text-[30px] font-black text-heading">{t('Backup & Export')}</h1>
        <p className="m-0 text-[13px] text-muted">{t('Restore-drill results')}</p>
      </div>
      <UntrackedNote />
      {body}
    </div>
  )
}
