import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { railLabelFor } from '@/screens/workshop/stages'
import { AbsentNote, JobSelect, KpiGrid, Labeled, OpsPage, ServerTotalsNote, useOpsAction } from './OpsKit'
import { liveOnly, opsApi, type BayBoardEntry, type BayOccupancy } from './ops-api'
import { useBayBoard } from './useWorkshopOps'

/** Service Bay Dashboard (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  Bays are real now (`service_bays`), and which car is in which bay is read
 *  from the job cards themselves — `job_cards.bay_id` on a job still on the
 *  floor — through `GET /workshop/bays/board`. Occupancy is never recorded on
 *  the bay, so the board cannot call a bay free while a car is in it, and the
 *  database refuses a second live job into the same bay.
 *
 *  What is honestly absent: how long a car has been in a bay (nothing records
 *  the moment it entered), and — for a technician, who sees only their own job
 *  cards — whether a bay with no visible job is really free. Such a bay is
 *  shown as "Not visible to you", never as free. */
type Bay = RowOf<'serviceBays'>

const KINDS = ['general', 'lift', 'alignment', 'diagnostic', 'wash'] as const
const KIND_LABEL: Record<string, string> = {
  general: 'General',
  lift: 'Lift',
  alignment: 'Alignment',
  diagnostic: 'Diagnostic',
  wash: 'Wash',
}
const OCCUPANCY_LABEL: Record<BayOccupancy, string> = {
  free: 'Free',
  occupied: 'Occupied',
  blocked: 'Out of service',
  unknown: 'Not visible to you',
}

function occupancyStyle(occupancy: BayOccupancy) {
  if (occupancy === 'blocked') return { background: 'var(--tint-orange)', color: 'var(--salis-orange)' }
  if (occupancy === 'occupied') return { background: 'var(--salis-blue)', color: 'white' }
  return { background: 'var(--tint-blue)', color: 'var(--salis-blue)' }
}

function BayCard({
  bay,
  mayEdit,
  onBlock,
  onFree,
}: {
  bay: BayBoardEntry
  mayEdit: boolean
  onBlock: (bay: BayBoardEntry) => void
  onFree: (bay: BayBoardEntry) => void
}) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-semibold text-heading">{rtl && bay.nameAr ? bay.nameAr : bay.name}</p>
          <p className="m-0 font-mono text-xs text-muted" dir="ltr">{bay.code}</p>
        </div>
        <Badge {...occupancyStyle(bay.occupancy)}>{t(OCCUPANCY_LABEL[bay.occupancy])}</Badge>
      </div>
      {bay.job ? (
        <div className="flex flex-col gap-1 text-[12.5px]">
          <p className="m-0 font-medium text-heading">{bay.job.vehicle}</p>
          <p className="m-0 text-muted">
            <span dir="ltr" className="font-mono">{bay.job.code}</span> · {t(railLabelFor(bay.job.stage ?? undefined))}
          </p>
          <p className="m-0 text-muted">
            {t('Technician')}: {bay.technician?.name ?? t('Unassigned')}
          </p>
        </div>
      ) : bay.occupancy === 'blocked' ? (
        <p className="m-0 text-[12.5px] text-muted">{bay.blockedReason ?? t('No reason recorded')}</p>
      ) : null}
      {mayEdit ? (
        <div className="flex flex-wrap gap-2">
          {bay.job ? (
            <Button size="sm" variant="subtle" onClick={() => onFree(bay)}>
              <Icon name="LogOut" size={13} />
              {t('Take Car Out')}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => onBlock(bay)}>
            <Icon name={bay.status === 'blocked' ? 'CheckCircle' : 'Construction'} size={13} />
            {bay.status === 'blocked' ? t('Return to Service') : t('Take Out of Service')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

export function ServiceBayDashboard() {
  const { t } = usePreferences()
  const { can } = useSession()
  const board = useBayBoard()
  const bays = useCollection('serviceBays')
  const create = useCreate('serviceBays')
  const update = useUpdate('serviceBays')
  const action = useOpsAction(['jobs'])
  const mayCreate = can('jobcards', 'c')
  const mayEdit = can('jobcards', 'e')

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
    }))
  }, [board.data, bays.data])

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

  const totals = board.data?.totals
  const kpis = totals
    ? [
        { label: t('Bays'), value: String(totals.bays), icon: 'LayoutGrid' },
        { label: t('Free'), value: String(totals.free), icon: 'CheckCircle' },
        { label: t('Occupied'), value: String(totals.occupied), icon: 'Car' },
        { label: t('Out of Service'), value: String(totals.blocked), icon: 'Construction', attention: totals.blocked > 0 },
      ]
    : []

  const loading = board.isLoading || bays.isLoading
  const failed = board.isError ? board.error : bays.isError ? bays.error : null

  const actions = (
    <>
      {mayEdit ? (
        <Button size="sm" variant="outline" onClick={() => setAssigning(true)} disabled={!opsApi}>
          <Icon name="ArrowRightLeft" size={14} />
          {t('Move Car Into Bay')}
        </Button>
      ) : null}
      {mayCreate ? (
        <Button size="sm" onClick={() => setAdding(true)}>
          <Icon name="Plus" size={14} />
          {t('Add Bay')}
        </Button>
      ) : null}
    </>
  )

  return (
    <OpsPage icon="LayoutGrid" title={t('Service Bay Dashboard')} subtitle={t('Which car is in which bay, read from the live job cards')} action={actions}>
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/bays/board" /> : null}
      <KpiGrid kpis={kpis} />
      {board.data && !board.data.occupancyComplete ? (
        <AbsentNote>
          {t('You see only the job cards assigned to you, so a bay with no job of yours is shown as not visible rather than free.')}
        </AbsentNote>
      ) : null}
      <AbsentNote>{t('Time in bay is not measured: nothing records the moment a car entered a bay.')}</AbsentNote>

      {failed ? (
        <Card className="p-6">
          <ErrorState description={failed.message} onRetry={() => void (board.refetch(), bays.refetch())} />
        </Card>
      ) : loading ? (
        <Loading />
      ) : entries.length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="LayoutGrid" title={t('No service bays yet')} description={t('Add the bays of this workshop to see which car is in each.')} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((bay) => (
            <BayCard key={bay.id} bay={bay} mayEdit={mayEdit} onBlock={toggleBlock} onFree={free} />
          ))}
        </div>
      )}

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
    </OpsPage>
  )
}
