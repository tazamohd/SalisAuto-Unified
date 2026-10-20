import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import {
  timeClockApi,
  type TimeClockCorrectionInput,
  type TimeClockEntryRow,
} from '@/data/repository'
import {
  ClockKpis,
  ClockStatusCard,
  CorrectionModal,
  DemoClockNotice,
  EntriesTable,
  NotLinkedNotice,
  OutsideReasonModal,
  PdplNotice,
  TIME_CLOCK_KEYS,
  VoidModal,
  localDate,
  useClockFormat,
  useServerClock,
} from './time-clock-parts'
import { usePunch } from './usePunch'

/* Technician App · Clock In/Out (BLK-013, pack T). The phone-density twin of
 * `TechnicianPortalTimeClock.tsx`, reading the same server sources the same
 * way: `GET /time-clock/current` (live shift, server clock, policy),
 * `GET /time-clock/summary` for the hour tiles (§A10 — never a sum of the rows
 * on screen), and the `timeClockEntries` collection, own-scoped by RLS for a
 * technician. The big punch buttons are the point of this screen; a punch
 * carries no time, the server stamps `now()`.
 *
 * It was MOCK_ONLY ("6h 35m elapsed, 30m break used" with a hardcoded
 * `clockedIn`) and then an honest gap state. With no API it stays honest:
 * a read-only notice, no punch button, the fixture's empty list. */
export function TechnicianAppClock() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { role, can } = useSession()
  const queryClient = useQueryClient()
  const live = timeClockApi !== null
  const canPunch = can('timeclock', 'c')
  const canCorrect = can('timeclock', 'e')
  const [correcting, setCorrecting] = useState<TimeClockEntryRow | null>(null)
  const [voiding, setVoiding] = useState<TimeClockEntryRow | null>(null)

  const current = useQuery({
    queryKey: TIME_CLOCK_KEYS.current,
    queryFn: () => timeClockApi!.current(),
    enabled: live,
  })
  const today = current.data ? localDate(current.data.serverNow, current.data.policy.timeZone) : undefined
  const todaySummary = useQuery({
    queryKey: TIME_CLOCK_KEYS.summary({ from: today, to: today }),
    queryFn: () => timeClockApi!.summary({ from: today, to: today }),
    enabled: live && today !== undefined,
  })
  const weekSummary = useQuery({
    queryKey: TIME_CLOCK_KEYS.summary({}),
    queryFn: () => timeClockApi!.summary(),
    enabled: live,
  })
  const entries = useCollection('timeClockEntries', { sort: 'clockInAt:desc', pageSize: 20 })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: TIME_CLOCK_KEYS.all })
    void queryClient.invalidateQueries({ queryKey: ['timeClockEntries'] })
  }
  /* The punch carries this garage's attendance evidence (CC-05): one location
   * fix read at the tap, and a WebAuthn user-verification assertion from the
   * device itself. `usePunch` owns that sequence and the outside-the-fence
   * reason round trip, so the phone and the desk screens enforce it alike. */
  const punch = usePunch(current.data)
  const correct = useMutation({
    mutationFn: (input: TimeClockCorrectionInput) =>
      timeClockApi!.correct(correcting!._id ?? '', input, correcting!._version),
    onSuccess: () => {
      setCorrecting(null)
      refresh()
    },
  })
  const voidEntry = useMutation({
    mutationFn: (reason: string) => timeClockApi!.voidEntry(voiding!._id ?? '', reason),
    onSuccess: () => {
      setVoiding(null)
      refresh()
    },
  })

  const fmt = useClockFormat(current.data?.policy.timeZone)
  /* A manager sees the branch's punches, so an answered, empty read means no
   * one has clocked in; a technician's own empty list keeps the table's
   * default wording. */
  const noEntries = canCorrect ? (
    <EmptyState
      icon="Clock"
      title="No time entries recorded"
      description="Entries appear here as technicians clock in and out."
    />
  ) : undefined
  const nowMs = useServerClock(current.data?.serverNow)

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none md:gap-6">
      {isMobile ? (
        <MobilePageHeader icon="Clock" title={t('Clock In/Out')} subtitle={t('Quick time punch and history')} />
      ) : (
        <PageHeader icon="Clock" title={t('Clock In/Out')} subtitle={t('Quick time punch and history')} />
      )}

      {!live ? <DemoClockNotice /> : null}

      {live && current.isLoading ? <Loading /> : null}
      {live && current.isError ? (
        <Card className="p-4">
          <ErrorState onRetry={() => void current.refetch()} />
        </Card>
      ) : null}
      {current.data ? (
        <>
          {!current.data.linked && role === 'technician' ? <NotLinkedNotice /> : null}
          {current.data.linked ? (
            <>
              <PdplNotice attendance={current.data.attendance} />
              <ClockStatusCard
                compact
                current={current.data}
                canPunch={canPunch}
                onPunch={punch.punch}
                busy={punch.busy}
                error={punch.error}
                fmt={fmt}
                nowMs={nowMs}
              />
            </>
          ) : null}
          <ClockKpis today={todaySummary} week={weekSummary} />
        </>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-heading">{t('Recent punches')}</h2>
        <EntriesTable
          caption="Recent punches"
          empty={noEntries}
          rows={entries.data ?? []}
          loading={entries.isLoading}
          error={entries.isError}
          onRetry={() => void entries.refetch()}
          fmt={fmt}
          nowMs={nowMs}
          maxShiftMinutes={current.data?.policy.maxShiftMinutes ?? 960}
          showTechnician={canCorrect}
          onCorrect={canCorrect && live ? setCorrecting : undefined}
          onVoid={canCorrect && live ? setVoiding : undefined}
        />
      </section>

      <CorrectionModal
        entry={correcting}
        onClose={() => {
          setCorrecting(null)
          correct.reset()
        }}
        onSubmit={(input) => correct.mutate(input)}
        busy={correct.isPending}
        error={correct.error}
        orgTimeZone={fmt.zone}
      />
      <OutsideReasonModal
        open={punch.outside !== null}
        onClose={punch.cancelOutside}
        onSubmit={punch.confirmOutside}
        busy={punch.busy}
        error={punch.error}
      />
      <VoidModal
        entry={voiding}
        onClose={() => {
          setVoiding(null)
          voidEntry.reset()
        }}
        onSubmit={(reason) => voidEntry.mutate(reason)}
        busy={voidEntry.isPending}
        error={voidEntry.error}
      />
    </div>
  )
}
