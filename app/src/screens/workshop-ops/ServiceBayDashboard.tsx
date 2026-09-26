import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import {
  SERVICE_BAY_TRANSITIONS,
  type BayBoardBay,
  type ServiceBayRow,
  type ServiceBayStatus,
} from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { Code, MoveButtons, OPS_KEY, OpsPage, Pill, StagePill, localDate, useRefreshOps, type Tone } from './shared'

/** Service Bay Dashboard (BLK-013 wave 2, pack AC, feature-map 043). Was the
 *  kit's all-zero tiles.
 *
 *  Every bay on the board comes from a record: the workshop's own bay register
 *  (`serviceBays`, `/workshop/bays`) and the bays today's bookings name
 *  (`appointments.bay`). A bay only bookings name is shown and marked
 *  "not registered" rather than dropped. A bay is **occupied** while a job
 *  card opened from a booking in it is on the floor (check-in to QC),
 *  **blocked** while the register says it is out of service, and **free**
 *  otherwise — all derived by `GET /workshop/bays/board`. Cars that walked in
 *  without a booking have no bay recorded, and the screen counts them rather
 *  than guessing where they are. */

const STATE: Record<BayBoardBay['state'], { label: string; tone: Tone }> = {
  occupied: { label: 'Occupied', tone: 'blue' },
  free: { label: 'Free', tone: 'neutral' },
  blocked: { label: 'Out of Service', tone: 'orange' },
}
const MOVE_LABEL: Partial<Record<ServiceBayStatus, string>> = {
  out_of_service: 'Take Out of Service',
  active: 'Return to Service',
  retired: 'Retire',
}
const STATUS_LABEL: Record<ServiceBayStatus, string> = {
  active: 'In Service',
  out_of_service: 'Out of Service',
  retired: 'Retired',
}

export function ServiceBayDashboard() {
  const { t } = usePreferences()
  const { can } = useSession()
  const date = localDate()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ServiceBayRow | null>(null)
  const board = useQuery({
    queryKey: [OPS_KEY, 'bay-board', date],
    queryFn: () => workshopOps!.bayBoard(date),
    enabled: workshopOps !== null,
  })
  const register = useCollection('serviceBays')
  const mayCreate = can('appointments', 'c')
  const mayEdit = can('appointments', 'e')

  const action = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Register Bay')}
    </Button>
  ) : null

  const boardColumns: Column<BayBoardBay>[] = [
    {
      header: 'Bay',
      cell: (b) => (
        <span className="flex flex-col gap-0.5">
          <Code>{b.code}</Code>
          {b.name ? <span className="text-[12px] text-muted">{b.name}</span> : null}
          {!b.registered ? <span className="text-[11.5px] text-salis-orange">{t('Not registered')}</span> : null}
        </span>
      ),
    },
    {
      header: 'Vehicle',
      cell: (b) => (b.jobs.length ? b.jobs.map((j) => j.vehicle).join(', ') : <span className="text-muted">—</span>),
    },
    {
      header: 'Job Card',
      cell: (b) =>
        b.jobs.length ? (
          <span className="flex flex-wrap gap-1.5">
            {b.jobs.map((j) => (
              <span key={j.id} className="flex items-center gap-1.5">
                <Code>{j.code}</Code>
                <StagePill stage={j.stage} />
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'Technician',
      cell: (b) => b.jobs.map((j) => j.technician).filter(Boolean).join(', ') || <span className="text-muted">—</span>,
    },
    {
      header: 'Booked Today',
      cell: (b) =>
        b.bookingsOnDate ? (
          <span>
            <span dir="ltr">{b.bookingsOnDate}</span>
            {b.firstBookingLabel ? (
              <span className="text-muted">
                {' · '}
                {t('first at')} <span dir="ltr">{b.firstBookingLabel}</span>
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">{t('None')}</span>
        ),
    },
    { header: 'Status', cell: (b) => <Pill tone={STATE[b.state].tone}>{t(STATE[b.state].label)}</Pill> },
  ]

  const registerColumns: Column<ServiceBayRow>[] = [
    { header: 'Bay', cell: (r) => r.code, code: true },
    { header: 'Name', cell: (r) => r.name ?? <span className="text-muted">—</span> },
    { header: 'Status', cell: (r) => <Pill tone={r.status === 'active' ? 'blue' : r.status === 'out_of_service' ? 'orange' : 'neutral'}>{t(STATUS_LABEL[r.status])}</Pill> },
    { header: 'Notes', cell: (r) => r.notes ?? <span className="text-muted">—</span> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: ServiceBayRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <MoveButtons
                  collection="serviceBays"
                  row={r}
                  status={r.status}
                  table={SERVICE_BAY_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.code}
                />
                {r.status !== 'retired' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.code}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  const modals = (
    <>
      {creating ? <BayFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <BayFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  const data = board.data
  return (
    <OpsPage icon="LayoutGrid" title="Service Bay Dashboard" subtitle="Live status of every workshop bay" action={action}>
      {modals}
      {workshopOps === null ? (
        <LiveOnlyNotice endpoint="workshop/bays/board" />
      ) : board.isError ? (
        <Card className="p-6">
          <ErrorState description={board.error?.message} onRetry={() => void board.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Bays', value: data.totals.bays, caption: `${data.totals.registered} ${t('registered')}`, highlight: true },
                { label: 'Occupied', value: data.totals.occupied, caption: 'A job card on the floor', tone: 'info' },
                { label: 'Free', value: data.totals.free, caption: 'Available' },
                { label: 'Blocked', value: data.totals.blocked, caption: 'Out of service', tone: 'warning' },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('Occupied means a job card opened from a booking in that bay is between check-in and quality check. Bays come from the bay register and from today’s bookings; a bay only a booking names is marked not registered.')}
            {data && data.walkInsWithoutBay > 0 ? (
              <>
                {' '}
                <span dir="ltr">{data.walkInsWithoutBay}</span> {t('walk-in jobs on the floor have no bay recorded, because they were not booked.')}
              </>
            ) : null}
          </SourceNote>
          <DataTable
            caption="Bay status"
            columns={boardColumns}
            rows={data?.bays ?? []}
            loading={board.isLoading}
            rowKey={(b) => b.code}
            mobileCard={(b) => (
              <>
                <MobileCardHeader title={b.code} trailing={<Pill tone={STATE[b.state].tone}>{t(STATE[b.state].label)}</Pill>} />
                <MobileCardRow label={t('Job Card')} value={b.jobs.map((j) => j.code).join(', ') || '—'} />
                <MobileCardRow label={t('Vehicle')} value={b.jobs.map((j) => j.vehicle).join(', ') || '—'} />
                <MobileCardRow label={t('Booked Today')} value={String(b.bookingsOnDate)} />
              </>
            )}
            empty={
              <EmptyState
                icon="LayoutGrid"
                title={t('No bays configured')}
                description={t('Register each bay by the label bookings use, such as Bay 1.')}
              />
            }
          />
        </>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-[15px] font-bold text-heading">{t('Bay Register')}</h2>
        {register.isError ? (
          <ErrorState description={register.error?.message} onRetry={() => void register.refetch()} />
        ) : (
          <DataTable
            caption="Bay register"
            columns={registerColumns}
            rows={register.data ?? []}
            loading={register.isLoading}
            rowKey={(r, i) => rowId(r) ?? `${r.code}-${i}`}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.code} trailing={<Pill tone={r.status === 'active' ? 'blue' : 'orange'}>{t(STATUS_LABEL[r.status])}</Pill>} />
                <MobileCardRow label={t('Name')} value={r.name ?? '—'} />
              </>
            )}
            empty={<EmptyState icon="LayoutGrid" title={t('No bays registered yet')} />}
          />
        )}
      </section>
    </OpsPage>
  )
}

const bayForm = z
  .object({ code: z.string(), name: z.string(), notes: z.string() })
  .transform((v) => ({ code: v.code.trim(), name: v.name.trim(), notes: v.notes.trim() }))
  .pipe(
    z.object({
      code: z.string().min(1, 'Enter the bay label bookings use').max(32),
      name: z.string().max(120),
      notes: z.string().max(2000),
    }),
  )

function BayFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: ServiceBayRow
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshOps()
  const create = useCreate('serviceBays')
  const update = useUpdate('serviceBays')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: bayForm,
    initial: {
      code: existingRecord?.code ?? '',
      name: existingRecord?.name ?? '',
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<ServiceBayRow>({ name: values.name, notes: values.notes }) })
        } else {
          const body: Record<string, unknown> = { code: values.code }
          if (values.name) body.name = values.name
          if (values.notes) body.notes = values.notes
          await create.mutateAsync({ input: asPatch<ServiceBayRow>({ ...body, status: 'active' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t(editing ? 'Bay updated' : 'Bay registered'), description: values.code })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'LayoutGrid'}
      title={t(editing ? 'Edit Bay' : 'Register Bay')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Register Bay')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="code"
          label="Bay Label"
          required
          readOnly={editing}
          placeholder={t('Bay 1')}
          hint={t('Exactly as bookings name it. Fixed once registered, because bookings point at it.')}
        />
        <Field name="name" label="Name" hint={t('What the bay is, such as Lift 2 or Alignment.')} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Register Bay')}
        </button>
      </Form>
    </Modal>
  )
}
