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
  TechnicianFilter,
  VoidModal,
  localDate,
  useClockFormat,
  useServerClock,
} from './time-clock-parts'
import { usePunch } from './usePunch'

/* Technician Portal · Time Clock (BLK-013, pack T). Was MOCK_ONLY (a
 * hardcoded `clockedIn = true`, "6h 30m today") and then an honest gap state:
 * there was no time-clock table to read. There is now —
 * `time_clock_entries`, the punch ledger (`server/drizzle/0039_time_clock.sql`
 * explains why it is not HR's `timesheets`).
 *
 * What this screen reads, all from the server:
 *  - `GET /time-clock/current` — the caller's live shift, the server's own
 *    clock (`serverNow`) and the org's attendance policy;
 *  - `GET /time-clock/summary` for today and for the policy week — the hour
 *    tiles are the server's aggregate, never a sum of the rows below (§A10);
 *  - the `timeClockEntries` collection — own entries for a technician (RLS
 *    scope `own`), the branch's for a manager.
 *
 * Punches (`timeclock:c`) carry no time: the server stamps `now()`. A manager
 * (`timeclock:e`) additionally gets a technician filter and the Correct / Void
 * actions, each requiring a reason; the server refuses a correction of one's
 * own entry.
 *
 * Dropped from the mock and not coming back without a source: "Billable %"
 * and the "Job Card" column. Per-job labour booking is a different capability;
 * nothing links a punch to a job.
 *
 * With no API (`timeClockApi === null`) there is no clock to punch against:
 * the screen says so, offers no punch button, and shows the fixture's empty
 * list — not an invented shift. */
export function TechnicianPortalTimeClock() {
  const { t } = usePreferences()
  const { role, can } = useSession()
  const isMobile = useIsMobile()
  const queryClient = useQueryClient()
  const live = timeClockApi !== null
  const canPunch = can('timeclock', 'c')
  const canCorrect = can('timeclock', 'e')
  const [technicianId, setTechnicianId] = useState('')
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
  const entries = useCollection('timeClockEntries', {
    sort: 'clockInAt:desc',
    pageSize: 50,
    ...(canCorrect && technicianId ? { filter: { technicianId } } : {}),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: TIME_CLOCK_KEYS.all })
    void queryClient.invalidateQueries({ queryKey: ['timeClockEntries'] })
  }
  /* Carries this garage's attendance evidence (CC-05) — see `usePunch`. */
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
  const nowMs = useServerClock(current.data?.serverNow)
  const maxShift = current.data?.policy.maxShiftMinutes ?? 960
  const rows = entries.data ?? []
  /* A manager's answered read with no entries says whose are missing — the
   * technician filtered to, or the whole branch. A technician's own empty list
   * keeps the table's default wording. */
  const noEntries =
    canCorrect && technicianId ? (
      <EmptyState
        icon="Clock"
        title="No time entries for this technician"
        description="Choose another technician, or all technicians, to see their punches."
      />
    ) : canCorrect ? (
      <EmptyState
        icon="Clock"
        title="No time entries recorded"
        description="Entries appear here as technicians clock in and out."
      />
    ) : undefined


  /* The state of the shift — and the buttons that change it. On a phone this
   * is the first thing on the page, directly under the header, because a
   * technician with gloves on opens this screen to clock in or out and must
   * not have to scroll past four summary tiles to reach the button. The
   * `compact` card uses `size="lg"` controls, which are the 52px targets the
   * master sets for a workshop phone. */
  const statusCard = current.data?.linked ? (
    <ClockStatusCard
      current={current.data}
      canPunch={canPunch}
      onPunch={punch.punch}
      busy={punch.busy}
      error={punch.error}
      fmt={fmt}
      nowMs={nowMs}
      compact={isMobile}
    />
  ) : null
  const pdpl = current.data?.linked ? <PdplNotice attendance={current.data.attendance} /> : null
  const notLinked =
    current.data && !current.data.linked && role === 'technician' ? <NotLinkedNotice /> : null
  const readStates = (
    <>
      {!live ? <DemoClockNotice /> : null}
      {live && current.isLoading ? (
        <Card className="p-4">
          <Loading />
        </Card>
      ) : null}
      {live && current.isError ? (
        <Card className="p-4">
          <ErrorState onRetry={() => void current.refetch()} />
        </Card>
      ) : null}
    </>
  )
  const kpis = current.data ? <ClockKpis today={todaySummary} week={weekSummary} /> : null
  const entriesCard = (
    <Card className={isMobile ? 'p-4' : 'p-4 md:p-5'}>
      <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <h2 className="text-sm font-semibold text-heading">{t('Time Entries')}</h2>
        {canCorrect ? <TechnicianFilter rows={rows} value={technicianId} onChange={setTechnicianId} /> : null}
      </div>
      <EntriesTable
        caption="Time Entries"
        empty={noEntries}
        rows={rows}
        loading={entries.isLoading}
        error={entries.isError}
        onRetry={() => void entries.refetch()}
        fmt={fmt}
        nowMs={nowMs}
        maxShiftMinutes={maxShift}
        showTechnician={canCorrect}
        onCorrect={canCorrect && live ? setCorrecting : undefined}
        onVoid={canCorrect && live ? setVoiding : undefined}
      />
    </Card>
  )
  const modals = (
    <>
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
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Clock" title={t('Time Clock')} subtitle={t('Clock in/out and time tracking')} />
        {statusCard}
        {readStates}
        {notLinked}
        {pdpl}
        {kpis}
        {entriesCard}
        {modals}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Clock" title={t('Time Clock')} subtitle={t('Clock in/out and time tracking')} />
      {readStates}
      {notLinked}
      {pdpl}
      {statusCard}
      {kpis}
      {entriesCard}
      {modals}
    </div>
  )
}
