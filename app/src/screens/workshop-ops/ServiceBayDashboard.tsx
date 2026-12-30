// Design: project/workshop-flow/TechBoard.dc.html
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { isOwnWorkScope } from '@contract'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { formatTime } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, JobSelect, Labeled, ServerTotalsNote, useOpsAction } from './OpsKit'
import { liveOnly, opsApi, type BayBoardEntry, type TechnicianBoardRow } from './ops-api'
import { useBayBoard, useTechnicianBoard, useUnassignedJobs } from './useWorkshopOps'
import { BayCard, BoardFigures, TechniciansPanel, UnassignedQueue } from './tech-board-parts'

/** Technicians and bays: the board the foreman runs the floor from (BOARD-049,
 *  first built as the Service Bay Dashboard).
 *
 *  Bays are real now (`service_bays`), and which car is in which bay is read
 *  from the job cards themselves — `job_cards.bay_id` on a job still on the
 *  floor — through `GET /workshop/bays/board`. Occupancy is never recorded on
 *  the bay, so the board cannot call a bay free while a car is in it, and the
 *  database refuses a second live job into the same bay.
 *
 *  Who is at work and the utilisation and billing figures come from the time
 *  clock, the job timers, leave and invoices through
 *  `GET /workshop/technicians/board`, which leaves out what the reader's role
 *  may not see. The jobs nobody is on are `GET /workshop/unassigned-jobs`.
 *
 *  What is honestly absent: how long a car has been in a bay (nothing records
 *  the moment it entered; the time on a bay card is work timed on the job),
 *  any suggestion of whom to assign, and — for a technician, who sees only
 *  their own job cards — whether a bay with no visible job is really free. Such
 *  a bay is shown as "Not visible to you", never as free. */
type Bay = RowOf<'serviceBays'>

const KINDS = ['general', 'lift', 'alignment', 'diagnostic', 'wash'] as const
const KIND_LABEL: Record<string, string> = {
  general: 'General',
  lift: 'Lift',
  alignment: 'Alignment',
  diagnostic: 'Diagnostic',
  wash: 'Wash',
}
type BoardTab = 'bays' | 'techs' | 'queue'
const TABS: readonly { id: BoardTab; label: string }[] = [
  { id: 'bays', label: 'Bays' },
  { id: 'techs', label: 'Technicians' },
  { id: 'queue', label: 'Unassigned' },
]

export function ServiceBayDashboard() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [tab, setTab] = useState<BoardTab>('bays')
  const { can, roleMeta } = useSession()
  const board = useBayBoard()
  const mayReadTechnicians = can('technicians', 'v')
  const techBoard = useTechnicianBoard(mayReadTechnicians)
  const waiting = useUnassignedJobs()
  /* A build with no API has no board to read, so it lists its own roster and
   * says nothing about what anyone is doing. */
  const roster = useCollection('technicians', { sort: 'name:asc', pageSize: MAX_PAGE_SIZE })
  const bays = useCollection('serviceBays')
  const create = useCreate('serviceBays')
  const update = useUpdate('serviceBays')
  const action = useOpsAction(['jobs'])
  const mayCreate = can('jobcards', 'c')
  const mayEdit = can('jobcards', 'e')
  /* A technician works on their own cards; the desk moves the cars. */
  const mayMove = mayEdit && !isOwnWorkScope(roleMeta.scope)

  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', code: '', kind: 'general' })
  const [assigning, setAssigning] = useState(false)
  const [pick, setPick] = useState({ jobId: '', bayId: '' })

  /* The board when the server can derive occupancy; otherwise the bays' own
   * records, with occupancy stated as unknown rather than guessed. */
  const entries: BayBoardEntry[] = useMemo(() => {
    if (board.data) return board.data.bays
    return ((bays.data ?? []) as readonly Bay[]).map((bay) => ({
      id: bay._id ?? bay.code,
      code: bay.code,
      name: bay.name,
      nameAr: bay.nameAr,
      kind: bay.kind,
      status: bay.status,
      occupancy: bay.status === 'blocked' ? 'blocked' : 'unknown',
      blockedReason: bay.blockedReason,
      blockedSince: bay.blockedSince,
      job: null,
      technician: null,
      nextBooking: null,
    }))
  }, [board.data, bays.data])

  /* The server sends no bookings to a reader of their own jobs only. */
  const bookingsKnown = opsApi !== null && can('appointments', 'v') && board.data?.occupancyComplete === true
  const freeBays = entries.filter((bay) => bay.occupancy === 'free')

  const addBay = async () => {
    await action.run(
      () => create.mutateAsync({ input: { name: draft.name.trim(), code: draft.code.trim() || undefined, kind: draft.kind as Bay['kind'] } }),
      'Bay added',
    )
    setAdding(false)
    setDraft({ name: '', code: '', kind: 'general' })
  }

  const toggleBlock = (bay: BayBoardEntry) =>
    void action.run(
      () =>
        update.mutateAsync({
          id: bay.id,
          patch: bay.status === 'blocked' ? { status: 'active' } : { status: 'blocked' },
        }),
      bay.status === 'blocked' ? 'Bay back in service' : 'Bay taken out of service',
    )

  const free = (bay: BayBoardEntry) =>
    void action.run(async () => {
      if (!opsApi || !bay.job) throw liveOnly()
      return opsApi.assignBay(bay.job.id, null)
    }, 'Car taken out of the bay')

  const assign = async () => {
    await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.assignBay(pick.jobId, pick.bayId)
    }, 'Car moved into the bay')
    setAssigning(false)
    setPick({ jobId: '', bayId: '' })
  }

  const technicians: readonly TechnicianBoardRow[] | undefined = useMemo(() => {
    if (opsApi) return techBoard.data?.technicians
    return roster.data?.map((tech) => ({
      id: (tech as { _id?: string })._id ?? tech.name,
      name: tech.name,
      specialty: tech.specialty ?? null,
      activeJobs: tech.jobs,
      state: null,
      currentJob: null,
      bay: null,
      efficiencyBps: null,
      needsCorrection: false,
    }))
  }, [techBoard.data, roster.data])
  const rosterRead = opsApi ? techBoard : roster

  const totals = board.data?.totals
  const waitingCount = waiting.data?.complete ? waiting.data.total : null

  const loading = board.isLoading || bays.isLoading
  const failed = board.isError ? board.error : bays.isError ? bays.error : null

  const actions = (
    <>
      {mayMove ? (
        <Button variant="secondary" onClick={() => setAssigning(true)} disabled={!opsApi}>
          <Icon name="ArrowRightLeft" size={18} />
          {t('Move Car Into Bay')}
        </Button>
      ) : null}
      {mayCreate ? (
        <Button onClick={() => setAdding(true)}>
          <Icon name="Plus" size={18} />
          {t('Add Bay')}
        </Button>
      ) : null}
    </>
  )

  const showBays = !isMobile || tab === 'bays'
  const showTechs = !isMobile || tab === 'techs'
  const showQueue = !isMobile || tab === 'queue'

  const linkClass =
    'inline-flex min-h-[44px] items-center justify-center rounded-md border border-solid border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:no-underline'
  const rota = <Link to="/staff-scheduling" className={linkClass}>{t('Shift rota')}</Link>
  const techView = <Link to="/technician-portal-my-jobs" className={linkClass}>{t('Technician view')}</Link>

  const bayActions = (bay: BayBoardEntry) =>
    mayEdit ? (
      <>
        {bay.job && mayMove ? (
          <Button size="sm" className="min-h-[44px]" variant="secondary" onClick={() => free(bay)}>
            <Icon name="LogOut" size={13} />
            {t('Take Car Out')}
          </Button>
        ) : null}
        <Button size="sm" className="min-h-[44px]" variant="ghost" onClick={() => toggleBlock(bay)}>
          <Icon name={bay.status === 'blocked' ? 'CheckCircle' : 'Construction'} size={13} />
          {bay.status === 'blocked' ? t('Return to Service') : t('Take Out of Service')}
        </Button>
      </>
    ) : null

  return (
    <BoardPage
      crumbs={[{ label: 'Dashboard', to: '/dashboard' }]}
      title="Technicians & bays"
      subtitle={
        board.dataUpdatedAt > 0 ? (
          <>
            {t('Today')} <bdi>{formatTime(new Date(board.dataUpdatedAt), language)}</bdi>
          </>
        ) : (
          'Which car is in which bay, read from the live job cards'
        )
      }
      backTo="/dashboard"
      actions={
        <>
          {rota}
          {techView}
          {actions}
        </>
      }
      phoneActions={
        <>
          {rota}
          {actions}
        </>
      }
      actionBar={<Link to="/technician-portal-my-jobs" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-md border border-solid border-salis-blue bg-card px-4 text-[15px] font-semibold text-link no-underline hover:no-underline">{t('Technician view')}</Link>}
    >
      {isMobile ? (
        <div role="tablist" aria-label={t('View')} className="flex gap-1 rounded-xl bg-chip p-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`h-11 flex-1 cursor-pointer rounded-lg border-0 text-[13px] font-semibold ${
                tab === item.id ? 'bg-card text-heading' : 'bg-transparent text-muted'
              }`}
            >
              {t(item.label)}
              {item.id === 'queue' && waitingCount !== null ? <span className="ms-1">({waitingCount})</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/bays/board" /> : null}
      {/* The phone design has no figures: its tabs go straight to the lists. */}
      {!isMobile ? (
        <BoardFigures totals={techBoard.data?.totals ?? null} bays={totals} waiting={waiting.data} />
      ) : null}
      {showBays && board.data && !board.data.occupancyComplete ? (
        <AbsentNote>
          {t('You see only the job cards assigned to you, so a bay with no job of yours is shown as not visible rather than free.')}
        </AbsentNote>
      ) : null}
      {showBays ? <AbsentNote>{t('Time in bay is not measured: nothing records the moment a car entered a bay.')}</AbsentNote> : null}

      {showBays ? (
      failed ? (
        <Card>
          <ErrorState description={failed.message} onRetry={() => void (board.refetch(), bays.refetch())} />
        </Card>
      ) : loading ? (
        <Card>
          <Loading label="Loading bays..." />
        </Card>
      ) : entries.length === 0 ? (
        <Card>
          <EmptyState icon="LayoutGrid" title={t('No service bays yet')} description={t('Add the bays of this workshop to see which car is in each.')} />
        </Card>
      ) : (
        <section aria-labelledby="bays-h" className="flex flex-col gap-3">
          <h2 id="bays-h" className="m-0 font-display text-base font-bold text-heading">
            <Bilingual en="Bays" inline />
            {totals ? (
              <span className="ms-2 text-[13px] font-normal text-muted">
                <span dir="ltr">{totals.occupied}</span> {t('occupied out of')} <span dir="ltr">{totals.bays}</span>
              </span>
            ) : null}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((bay) => (
              <BayCard key={bay.id} bay={bay} bookingsKnown={bookingsKnown} actions={bayActions(bay)} />
            ))}
          </div>
        </section>
      )
      ) : null}

      {showTechs || showQueue ? (
        <div className={isMobile ? 'flex flex-col gap-4' : 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'}>
          {showTechs && mayReadTechnicians ? (
            <TechniciansPanel
              rows={technicians}
              read={{ isLoading: rosterRead.isLoading, error: rosterRead.error, retry: () => void rosterRead.refetch() }}
            />
          ) : null}
          {showQueue ? (
            <div className="flex flex-col gap-4">
              {/* The board's "Suggestion only" card: nothing produces suggestions. */}
              <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />
              {opsApi ? (
                <UnassignedQueue
                  waiting={waiting.data}
                  read={{ isLoading: waiting.isLoading, error: waiting.error, retry: () => void waiting.refetch() }}
                  technicians={technicians ?? []}
                />
              ) : (
                <Card className="flex flex-col gap-2 p-4">
                  <h2 className="m-0 font-display text-base font-bold text-heading">
                    <Bilingual en="Unassigned" inline />
                  </h2>
                  <AbsentNote>{t('This list needs the live server, which this build is not connected to.')}</AbsentNote>
                </Card>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add Bay"
        icon="LayoutGrid"
        footer={
          <Button onClick={() => void addBay()} disabled={action.busy || draft.name.trim() === ''}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Name')}>
            <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label={t('Name')} />
          </Labeled>
          <Labeled label={t('Code')}>
            <Input value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} aria-label={t('Code')} dir="ltr" />
          </Labeled>
          <Labeled label={t('Kind')}>
            <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} aria-label={t('Kind')}>
              {KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(KIND_LABEL[kind] ?? kind)}
                </option>
              ))}
            </Select>
          </Labeled>
        </div>
      </Modal>

      <Modal
        open={assigning}
        onClose={() => setAssigning(false)}
        title="Move Car Into Bay"
        icon="ArrowRightLeft"
        footer={
          <Button onClick={() => void assign()} disabled={action.busy || !pick.jobId || !pick.bayId}>
            {t('Move')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Job Card')}>
            <JobSelect value={pick.jobId} onChange={(jobId) => setPick({ ...pick, jobId })} onFloorOnly />
          </Labeled>
          <Labeled label={t('Bay')}>
            <Select value={pick.bayId} onChange={(e) => setPick({ ...pick, bayId: e.target.value })} aria-label={t('Bay')}>
              <option value="">{t('Choose a free bay')}</option>
              {freeBays.map((bay) => (
                <option key={bay.id} value={bay.id}>
                  {`${bay.code} · ${bay.name}`}
                </option>
              ))}
            </Select>
          </Labeled>
        </div>
      </Modal>
    </BoardPage>
  )
}
