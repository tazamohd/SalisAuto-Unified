import { useId, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import {
  adminRemainderApi,
  RepositoryError,
  type WorkshopToolLateReturns,
  type WorkshopToolMaintenanceDue,
  type WorkshopToolSummary,
} from '@/data/repository'
import { MAX_PAGE_SIZE, queryKeys, useCollection, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { TOOL_CATEGORY_OPTIONS, ToolFormModal, useTechnicianOptions } from './ToolFormModal'

/** Tools (BLK-013). Was an honest gap about nine "system tools" with no
 *  backend; the capability's own spec (`232-Tools.png`, "Tools Management —
 *  manage tools and equipment inventory") is the workshop's tool register, and
 *  that is what this now is: `workshopTools` (`/workshop-tools`, gated on
 *  `inventory`) plus the append-only `workshopToolCheckouts` log.
 *
 *  Who has a tool is never typed: **Check out** and **Return** call
 *  `POST /workshop-tools/:id/checkout|return`, which move the status and
 *  append the log row in one transaction, and the database refuses to edit or
 *  delete the log. Warranty cover is a link to `equipmentWarranties`, not a
 *  copy. The counts above the list — out, in maintenance, calibration overdue
 *  or due within 30 days — come from `GET /workshop-tools/summary` over the
 *  whole register, never from the page this screen holds; on a build with no
 *  API they are replaced by a note saying so.
 *
 *  GL-10 finished the register with the three things a tool crib does beyond
 *  issuing: a technician **asks** for a tool and someone with the approve
 *  letter decides (`workshopToolRequests`, read-only here — the decision is a
 *  route, not a form); a checkout carries the date it is **promised back**, so
 *  `GET /workshop-tools/late-returns` can name what is overdue; and a tool on
 *  a **service interval** earns a reminder from
 *  `GET /workshop-tools/maintenance-due`. A loan with no promised date is
 *  open-ended and is never shown as late — it is counted separately, because
 *  "nobody said when" is not "overdue". */
type Tool = RowOf<'workshopTools'>

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(TOOL_CATEGORY_OPTIONS.map((o) => [o.value, o.label]))
const STATUS_LABEL: Record<string, string> = {
  available: 'Available',
  checked_out: 'Checked out',
  maintenance: 'Maintenance',
  retired: 'Retired',
}
const REQUEST_STATUS_LABEL: Record<string, string> = {
  pending: 'Waiting for a decision',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Withdrawn',
  fulfilled: 'Checked out',
}
const SERVICE_STANDING_LABEL: Record<'overdue' | 'due_soon' | 'never_serviced', string> = {
  overdue: 'Overdue',
  due_soon: 'Due soon',
  never_serviced: 'Never serviced',
}
const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  available: ['var(--tint-blue)', 'var(--salis-blue)'],
  checked_out: ['var(--tint-orange)', 'var(--salis-orange)'],
  maintenance: ['var(--tint-navy)', 'var(--salis-navy)'],
  retired: ['var(--tint-neutral)', 'var(--text-muted)'],
}

const SUMMARY_KEY = ['workshop-tools', 'summary'] as const
const LATE_KEY = ['workshop-tools', 'late-returns'] as const
const SERVICE_KEY = ['workshop-tools', 'maintenance-due'] as const

function useToolSummary() {
  return useQuery<WorkshopToolSummary>({
    queryKey: SUMMARY_KEY,
    queryFn: () => adminRemainderApi!.toolSummary(),
    enabled: adminRemainderApi !== null,
  })
}

function useLateReturns() {
  return useQuery<WorkshopToolLateReturns>({
    queryKey: LATE_KEY,
    queryFn: () => adminRemainderApi!.toolLateReturns(),
    enabled: adminRemainderApi !== null,
  })
}

function useServiceDue() {
  return useQuery<WorkshopToolMaintenanceDue>({
    queryKey: SERVICE_KEY,
    queryFn: () => adminRemainderApi!.toolMaintenanceDue(),
    enabled: adminRemainderApi !== null,
  })
}

/** Everything a checkout, a return, a decision or a service can change. The
 *  register, its log, its queue and the three server-side aggregates move
 *  together or the screen shows two different answers at once. */
async function refreshTools(client: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.all('workshopTools') }),
    client.invalidateQueries({ queryKey: queryKeys.all('workshopToolCheckouts') }),
    client.invalidateQueries({ queryKey: queryKeys.all('workshopToolRequests') }),
    client.invalidateQueries({ queryKey: SUMMARY_KEY }),
    client.invalidateQueries({ queryKey: LATE_KEY }),
    client.invalidateQueries({ queryKey: SERVICE_KEY }),
  ])
}

function CheckoutModal({ tool, onClose }: { tool: Tool | null; onClose: () => void }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReadRoster = can('technicians', 'v')
  const toast = useToast()
  const client = useQueryClient()
  const ids = { tech: useId(), note: useId(), due: useId() }
  const [technicianId, setTechnicianId] = useState('')
  const [expectedReturnOn, setExpectedReturnOn] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const returning = tool?.status === 'checked_out'

  const close = () => {
    if (pending) return
    setTechnicianId('')
    setExpectedReturnOn('')
    setNote('')
    setProblem(null)
    onClose()
  }

  const submit = async () => {
    const id = rowId(tool)
    if (!tool || !id || !adminRemainderApi) return
    if (!returning && !technicianId) {
      setProblem(t('Choose the technician taking the tool.'))
      return
    }
    setPending(true)
    setProblem(null)
    try {
      if (returning) await adminRemainderApi.returnTool(id, note ? { note } : {})
      else
        await adminRemainderApi.checkoutTool(id, {
          technicianId,
          ...(expectedReturnOn ? { expectedReturnOn } : {}),
          ...(note ? { note } : {}),
        })
      await refreshTools(client)
      toast.show({ title: (returning ? t('Tool returned') : t('Tool checked out')), description: tool.name })
      setPending(false)
      close()
    } catch (cause) {
      setProblem(cause instanceof RepositoryError ? cause.message : String(cause))
      setPending(false)
    }
  }

  return (
    <Modal
      open={Boolean(tool)}
      onClose={close}
      variant="crud"
      icon={returning ? 'ArrowDownLeft' : 'LogOut'}
      title={(returning ? t('Return tool') : t('Check out tool'))}
      dismissible={!pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={close} disabled={pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={pending || !adminRemainderApi || (!returning && !mayReadRoster)}>
            {pending ? t('Saving...') : (returning ? t('Record return') : t('Record checkout'))}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] text-body">
          <span dir="ltr" className="font-mono">{tool?.code}</span> · {tool?.name}
        </p>
        {returning ? (
          <>
            <p className="m-0 text-[13px] text-muted">
              {t('Held by')} {tool?.holderTechnicianName ?? '—'}
            </p>
            {tool?.expectedReturnOn ? (
              <p className="m-0 text-[12.5px] text-muted">
                {t('Was due back')} <span dir="ltr">{tool.expectedReturnOn}</span>
              </p>
            ) : null}
          </>
        ) : mayReadRoster ? (
          <TechnicianSelect id={ids.tech} value={technicianId} onChange={setTechnicianId} />
        ) : (
          <p className="m-0 text-[12.5px] text-salis-orange">
            {t('Your role cannot read the technician roster, so it cannot choose who takes the tool.')}
          </p>
        )}
        {returning ? null : (
          <label htmlFor={ids.due} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Due back')}
            <Input
              id={ids.due}
              type="date"
              dir="ltr"
              value={expectedReturnOn}
              onChange={(e) => setExpectedReturnOn(e.target.value)}
              inputSize="sm"
            />
            <span className="text-[11.5px] font-normal text-muted">
              {t('Leave empty for a tool handed over for a few minutes. A loan with no date is never counted late.')}
            </span>
          </label>
        )}
        <label htmlFor={ids.note} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Note (optional)')}
          <Input id={ids.note} value={note} onChange={(e) => setNote(e.target.value)} inputSize="sm" />
        </label>
        {problem ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange">{problem}</p> : null}
      </div>
    </Modal>
  )
}

/** Ask for a tool (GL-10). A technician holds `inventory:v` and nothing more,
 *  so this is the one write they can make here — and it writes no tool, moves
 *  no status and hands nothing over. The decision belongs to whoever holds the
 *  approve letter, in the queue below. */
function RequestModal({ tool, onClose }: { tool: Tool | null; onClose: () => void }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReadRoster = can('technicians', 'v')
  const toast = useToast()
  const client = useQueryClient()
  const ids = { tech: useId(), from: useId(), due: useId(), reason: useId() }
  const [technicianId, setTechnicianId] = useState('')
  const [neededFrom, setNeededFrom] = useState('')
  const [expectedReturnOn, setExpectedReturnOn] = useState('')
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const close = () => {
    if (pending) return
    setTechnicianId('')
    setNeededFrom('')
    setExpectedReturnOn('')
    setReason('')
    setProblem(null)
    onClose()
  }

  const submit = async () => {
    const id = rowId(tool)
    if (!tool || !id || !adminRemainderApi) return
    if (!technicianId) {
      setProblem(t('Choose the technician asking for the tool.'))
      return
    }
    if (!expectedReturnOn) {
      setProblem(t('Give the date the tool comes back. A request is a promise to return it.'))
      return
    }
    setPending(true)
    setProblem(null)
    try {
      await adminRemainderApi.requestTool(id, {
        technicianId,
        expectedReturnOn,
        ...(neededFrom ? { neededFrom } : {}),
        ...(reason ? { reason } : {}),
      })
      await refreshTools(client)
      toast.show({ title: t('Tool requested'), description: tool.name })
      setPending(false)
      close()
    } catch (cause) {
      setProblem(cause instanceof RepositoryError ? cause.message : String(cause))
      setPending(false)
    }
  }

  return (
    <Modal
      open={Boolean(tool)}
      onClose={close}
      variant="crud"
      icon="ClipboardList"
      title={t('Request tool')}
      dismissible={!pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={close} disabled={pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={pending || !adminRemainderApi || !mayReadRoster}>
            {pending ? t('Saving...') : t('Send request')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] text-body">
          <span dir="ltr" className="font-mono">{tool?.code}</span> · {tool?.name}
        </p>
        {mayReadRoster ? (
          <TechnicianSelect id={ids.tech} value={technicianId} onChange={setTechnicianId} />
        ) : (
          <p className="m-0 text-[12.5px] text-salis-orange">
            {t('Your role cannot read the technician roster, so it cannot name who is asking.')}
          </p>
        )}
        <label htmlFor={ids.from} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Needed from (optional)')}
          <Input id={ids.from} type="date" dir="ltr" value={neededFrom} onChange={(e) => setNeededFrom(e.target.value)} inputSize="sm" />
        </label>
        <label htmlFor={ids.due} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Due back')}
          <Input id={ids.due} type="date" dir="ltr" value={expectedReturnOn} onChange={(e) => setExpectedReturnOn(e.target.value)} inputSize="sm" />
        </label>
        <label htmlFor={ids.reason} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('What it is for (optional)')}
          <Input id={ids.reason} value={reason} onChange={(e) => setReason(e.target.value)} inputSize="sm" />
        </label>
        {problem ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange">{problem}</p> : null}
      </div>
    </Modal>
  )
}

/** Record that a tool was serviced (GL-10). This is the only thing that moves
 *  the last-service and next-due dates — a generic edit sets the interval, not
 *  the history. `Calibration due` is left alone: a certificate from outside is
 *  a different fact from work the shop did. */
function ServiceModal({ tool, onClose }: { tool: Tool | null; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const ids = { on: useId(), interval: useId(), next: useId(), note: useId() }
  const [servicedOn, setServicedOn] = useState('')
  const [interval, setInterval] = useState('')
  const [nextDueOn, setNextDueOn] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const close = () => {
    if (pending) return
    setServicedOn('')
    setInterval('')
    setNextDueOn('')
    setNote('')
    setProblem(null)
    onClose()
  }

  const submit = async () => {
    const id = rowId(tool)
    if (!tool || !id || !adminRemainderApi) return
    const days = interval.trim() ? Number(interval) : undefined
    if (days !== undefined && (!Number.isInteger(days) || days < 1)) {
      setProblem(t('A service interval is a whole number of days, at least one.'))
      return
    }
    setPending(true)
    setProblem(null)
    try {
      await adminRemainderApi.serviceTool(id, {
        ...(servicedOn ? { servicedOn } : {}),
        ...(days !== undefined ? { maintenanceIntervalDays: days } : {}),
        ...(nextDueOn ? { nextDueOn } : {}),
        ...(note ? { note } : {}),
      })
      await refreshTools(client)
      toast.show({ title: t('Service recorded'), description: tool.name })
      setPending(false)
      close()
    } catch (cause) {
      setProblem(cause instanceof RepositoryError ? cause.message : String(cause))
      setPending(false)
    }
  }

  return (
    <Modal
      open={Boolean(tool)}
      onClose={close}
      variant="crud"
      icon="Wrench"
      title={t('Record service')}
      dismissible={!pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={close} disabled={pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={pending || !adminRemainderApi}>
            {pending ? t('Saving...') : t('Record service')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] text-body">
          <span dir="ltr" className="font-mono">{tool?.code}</span> · {tool?.name}
        </p>
        <label htmlFor={ids.on} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Serviced on')}
          <Input id={ids.on} type="date" dir="ltr" value={servicedOn} onChange={(e) => setServicedOn(e.target.value)} inputSize="sm" />
          <span className="text-[11.5px] font-normal text-muted">
            {t('Leave empty for today, as the workshop’s own calendar reads it.')}
          </span>
        </label>
        <label htmlFor={ids.interval} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Service every (days)')}
          <Input
            id={ids.interval}
            type="number"
            min={1}
            step={1}
            dir="ltr"
            inputMode="numeric"
            value={interval}
            onChange={(e) => setInterval(e.target.value)}
            inputSize="sm"
            className="font-mono"
          />
          <span className="text-[11.5px] font-normal text-muted">
            {t('Leave empty to keep the interval this tool already has.')}
          </span>
        </label>
        <label htmlFor={ids.next} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Next service due (optional)')}
          <Input id={ids.next} type="date" dir="ltr" value={nextDueOn} onChange={(e) => setNextDueOn(e.target.value)} inputSize="sm" />
          <span className="text-[11.5px] font-normal text-muted">
            {t('A booked visit wins over the interval. Leave empty to count the interval from the service date.')}
          </span>
        </label>
        <label htmlFor={ids.note} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Note (optional)')}
          <Input id={ids.note} value={note} onChange={(e) => setNote(e.target.value)} inputSize="sm" />
        </label>
        {problem ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange">{problem}</p> : null}
      </div>
    </Modal>
  )
}

function TechnicianSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const { t } = usePreferences()
  const { options } = useTechnicianOptions(t('Choose a technician'))
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
      {t('Technician')}
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="w-full">
        {options.map((o) => (
          <option key={o.value || 'none'} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  )
}

/** The last entries of the append-only log, newest first. */
function CheckoutLog() {
  const { t } = usePreferences()
  const { data: rows = [], isLoading, isError } = useCollection('workshopToolCheckouts', { pageSize: 20, sort: 'recordedAt:desc' })
  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Checkout log')}</p>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <p className="m-0 text-[12.5px] text-salis-orange">{t('The checkout log could not be loaded.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('No checkouts recorded yet.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {rows.map((entry, i) => (
            <li key={rowId(entry) ?? i} className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span dir="ltr" className="font-mono text-[11px] text-muted">{entry.recordedAt.slice(0, 16).replace('T', ' ')}</span>
              <span dir="ltr" className="font-mono">{entry.toolCode}</span>
              <span className="font-semibold text-heading">{(entry.action === 'checkout' ? t('Checked out') : t('Returned'))}</span>
              <span className="text-body">{entry.technicianName ?? '—'}</span>
              {entry.note ? <span className="text-muted">· {entry.note}</span> : null}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-[11.5px] text-muted">{t('The log cannot be edited or deleted — the database refuses it.')}</p>
    </Card>
  )
}

/** The queue: who asked for what, and what was decided (GL-10). Read from the
 *  `workshopToolRequests` collection, which is read-only — approve, reject and
 *  cancel are routes, because the status and the decision columns move
 *  together or the record is not an approval record. */
function RequestQueue() {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayDecide = can('inventory', 'a')
  const toast = useToast()
  const client = useQueryClient()
  const [deciding, setDeciding] = useState<string | null>(null)
  const { data: rows = [], isLoading, isError } = useCollection('workshopToolRequests', { pageSize: 20, sort: 'createdAt:desc' })
  /* How many are waiting is the server's count over every request, not over
     the twenty newest this card holds. Same query as the totals above, so it
     is one request, not two. */
  const summary = useToolSummary()

  const decide = async (id: string, outcome: 'approve' | 'reject' | 'cancel', label: string) => {
    if (!adminRemainderApi) return
    setDeciding(id)
    try {
      await adminRemainderApi.decideToolRequest(id, outcome)
      await refreshTools(client)
      toast.show({ title: label })
    } catch (cause) {
      toast.show({
        title: t('The decision was not recorded'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
    setDeciding(null)
  }

  const statusLabel = (status: string) => t(REQUEST_STATUS_LABEL[status] ?? status)

  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">
        {t('Tool requests')}
        {summary.data ? (
          <span className="font-normal text-muted">
            {' · '}
            {summary.data.requests.pending} {t('Waiting for a decision')}
          </span>
        ) : null}
      </p>
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <p className="m-0 text-[12.5px] text-salis-orange">{t('The tool requests could not be loaded.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('No tool has been requested yet.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((req, i) => {
            const id = rowId(req)
            const busy = deciding !== null
            return (
              <li key={id ?? i} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span dir="ltr" className="font-mono">{req.toolCode}</span>
                <span className="text-body">{req.technicianName}</span>
                <span className="text-muted">
                  {t('Due back')} <span dir="ltr">{req.expectedReturnOn}</span>
                </span>
                <Badge
                  background={req.status === 'pending' ? 'var(--tint-orange)' : 'var(--tint-blue)'}
                  color={req.status === 'pending' ? 'var(--salis-orange)' : 'var(--salis-blue)'}
                >
                  {statusLabel(req.status)}
                </Badge>
                {req.reason ? <span className="text-muted">· {req.reason}</span> : null}
                {req.status === 'pending' && mayDecide && id ? (
                  <span className="flex items-center gap-2">
                    <Button size="sm" variant="subtle" disabled={busy || !adminRemainderApi} onClick={() => void decide(id, 'approve', t('Request approved'))}>
                      <Icon name="Check" size={13} />
                      {t('Approve')}
                    </Button>
                    <Button size="sm" variant="subtle" disabled={busy || !adminRemainderApi} onClick={() => void decide(id, 'reject', t('Request rejected'))}>
                      <Icon name="X" size={13} />
                      {t('Reject')}
                    </Button>
                  </span>
                ) : null}
                {req.status === 'pending' && !mayDecide && id ? (
                  <Button size="sm" variant="subtle" disabled={deciding !== null || !adminRemainderApi} onClick={() => void decide(id, 'cancel', t('Request withdrawn'))}>
                    {t('Withdraw')}
                  </Button>
                ) : null}
                {req.decisionNote ? <span className="text-muted">· {req.decisionNote}</span> : null}
              </li>
            )
          })}
        </ul>
      )}
      <p className="m-0 text-[11.5px] text-muted">
        {t('A request is decided here, never edited: approving one is what lets the tool be checked out to that technician.')}
      </p>
    </Card>
  )
}

/** The late list, computed by the server over the whole register against the
 *  workshop's own calendar day — never the browser's clock. A tool out with no
 *  promised date is not here: it is open-ended, which the totals count on its
 *  own line. */
function LateReturns() {
  const { t } = usePreferences()
  const late = useLateReturns()
  const rows = late.data?.rows ?? []
  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Late returns')}</p>
      {late.isLoading ? (
        <Loading />
      ) : late.isError ? (
        <p className="m-0 text-[12.5px] text-salis-orange">{t('The late-return list could not be loaded.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('Every tool that is out is still within its date.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span dir="ltr" className="font-mono">{row.code}</span>
              <span className="text-body">{row.name}</span>
              <span className="text-muted">{row.holderTechnicianName ?? '—'}</span>
              <span className="text-muted">
                {t('Was due back')} <span dir="ltr">{row.expectedReturnOn}</span>
              </span>
              <Badge
                background={row.severity === 'critical' ? 'var(--tint-orange)' : 'var(--tint-navy)'}
                color={row.severity === 'critical' ? 'var(--salis-orange)' : 'var(--salis-navy)'}
              >
                {`${t('Days late')} ${row.daysLate}`}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {late.data ? (
        <p className="m-0 text-[11.5px] text-muted">
          {t('As of')} <span dir="ltr">{late.data.asOf}</span> · <span dir="ltr" translate="no">{late.data.timezone}</span>
        </p>
      ) : null}
    </Card>
  )
}

/** Service reminders: overdue first, then tools on a schedule that have never
 *  been serviced, then the ones falling due inside the window. */
function ServiceDue({ onRecord }: { onRecord: ((toolId: string) => void) | null }) {
  const { t } = usePreferences()
  const due = useServiceDue()
  const rows = due.data?.rows ?? []
  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Service due')}</p>
      {due.isLoading ? (
        <Loading />
      ) : due.isError ? (
        <p className="m-0 text-[12.5px] text-salis-orange">{t('The service reminders could not be loaded.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('No tool on a service schedule is due.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {rows.map((row) => (
            <li key={row.toolId} className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span dir="ltr" className="font-mono">{row.toolCode}</span>
              <span className="text-body">{row.toolName}</span>
              <span className="text-muted">
                {row.dueOn ? (
                  <>
                    {t('Due')} <span dir="ltr">{row.dueOn}</span>
                  </>
                ) : (
                  t('No service recorded yet')
                )}
              </span>
              <Badge
                background={row.severity === 'critical' ? 'var(--tint-orange)' : 'var(--tint-navy)'}
                color={row.severity === 'critical' ? 'var(--salis-orange)' : 'var(--salis-navy)'}
              >
                {t(SERVICE_STANDING_LABEL[row.standing])}
              </Badge>
              {onRecord ? (
                <Button size="sm" variant="subtle" onClick={() => onRecord(row.toolId)} disabled={!adminRemainderApi}>
                  {t('Record service')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {due.data ? (
        <p className="m-0 text-[11.5px] text-muted">
          {`${t('Counted as due soon within')} ${due.data.windowDays} ${t('days')}`}
        </p>
      ) : null}
    </Card>
  )
}

export function Tools() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const mayCreate = can('inventory', 'c')
  const mayEdit = can('inventory', 'e')
  const { data, isLoading, isError, error, refetch } = usePagedCollection('workshopTools', { pageSize: MAX_PAGE_SIZE })
  const rows = data?.rows ?? []
  const summary = useToolSummary()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Tool | null>(null)
  const [moving, setMoving] = useState<Tool | null>(null)
  const [asking, setAsking] = useState<Tool | null>(null)
  const [servicing, setServicing] = useState<Tool | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.name, r.serialNumber ?? '', r.location ?? ''].some((v) => v.toLowerCase().includes(needle)),
    )
  }, [rows, query])

  /* The reminder card knows a tool id; the modal wants the row. A reminder for
     a tool outside the page this screen holds simply offers no button. */
  const recordService = mayEdit
    ? (toolId: string) => {
        const found = rows.find((r) => rowId(r) === toolId)
        if (found) setServicing(found)
      }
    : null

  const stats: Stat[] = summary.data
    ? [
        { label: 'Tools', value: summary.data.tools, caption: 'In the register', highlight: true },
        { label: 'Checked out', value: summary.data.byStatus.checkedOut, caption: 'Held by a technician', tone: 'info' },
        { label: 'Late returns', value: summary.data.loans.late, caption: 'Past the promised date', tone: 'warning' },
        { label: 'Service overdue', value: summary.data.maintenance.overdue, caption: 'Past the service date', tone: 'warning' },
        { label: 'Calibration overdue', value: summary.data.calibration.overdue, caption: 'Past the due date', tone: 'warning' },
        { label: 'Calibration due soon', value: summary.data.calibration.dueSoon, caption: 'Within 30 days' },
      ]
    : []

  const statusBadge = (r: Tool) => {
    const [bg, fg] = STATUS_PALETTE[r.status] ?? STATUS_PALETTE.available
    return <Badge background={bg} color={fg}>{t(STATUS_LABEL[r.status] ?? r.status)}</Badge>
  }

  const actions = (r: Tool) => (
    <div className="flex flex-wrap items-center gap-2">
      {mayEdit && (r.status === 'available' || r.status === 'checked_out') ? (
        <Button size="sm" variant="subtle" onClick={() => setMoving(r)} disabled={!adminRemainderApi}>
          <Icon name={r.status === 'checked_out' ? 'ArrowDownLeft' : 'LogOut'} size={13} />
          {(r.status === 'checked_out' ? t('Return') : t('Check out'))}
        </Button>
      ) : null}
      {/* Asking needs only the view grant a technician already holds, which is
          the point of the request step: the decision is someone else's. */}
      {r.status !== 'retired' ? (
        <Button size="sm" variant="subtle" onClick={() => setAsking(r)} disabled={!adminRemainderApi} aria-label={t('Request tool')}>
          <Icon name="ClipboardList" size={13} />
          {t('Request')}
        </Button>
      ) : null}
      {mayEdit ? (
        <Button size="sm" variant="subtle" onClick={() => setServicing(r)} disabled={!adminRemainderApi} aria-label={t('Record service')}>
          <Icon name="Wrench" size={13} />
        </Button>
      ) : null}
      {mayEdit ? (
        <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={t('Edit tool')}>
          <Icon name="Pencil" size={13} />
        </Button>
      ) : null}
    </div>
  )

  const columns: Column<Tool>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Name', cell: (r) => r.name },
    { header: 'Category', cell: (r) => t(CATEGORY_LABEL[r.category] ?? r.category) },
    { header: 'Location', cell: (r) => r.location ?? '—' },
    { header: 'Issued to', cell: (r) => r.assignedTechnicianName ?? '—' },
    { header: 'Calibration due', cell: (r) => <span dir="ltr" className="text-muted">{r.calibrationDue ?? '—'}</span> },
    {
      header: 'Due back',
      cell: (r) =>
        r.status === 'checked_out' ? (
          <span dir="ltr" className="text-muted">{r.expectedReturnOn ?? '—'}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'Service due',
      cell: (r) =>
        r.maintenanceIntervalDays === null ? (
          <span className="text-muted">{t('Not tracked')}</span>
        ) : (
          <span dir="ltr" className="text-muted">{r.maintenanceDue ?? '—'}</span>
        ),
    },
    {
      header: 'Status',
      cell: (r) => (
        <span className="flex flex-col gap-0.5">
          {statusBadge(r)}
          {r.holderTechnicianName ? <span className="text-[11px] text-muted">{r.holderTechnicianName}</span> : null}
        </span>
      ),
    },
    { header: 'Actions', cell: actions },
  ]

  const totals = !adminRemainderApi ? (
    <Card className="flex items-start gap-3 p-4">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <p className="m-0 text-[13px] text-body">
        {t('Register totals and calibration counts are computed by the server over every tool, and checkouts are recorded there, so both need the API:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-[11px]">workshop-tools/summary</span>
      </p>
    </Card>
  ) : summary.isError ? (
    <p className="m-0 text-[12.5px] text-salis-orange">{t('The register totals could not be loaded.')}</p>
  ) : stats.length > 0 ? (
    <StatRow stats={stats} />
  ) : null

  const addButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add tool')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, name, serial or location')}
      aria-label={t('Search tools')}
      inputSize="sm"
    />
  )

  const table = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Tools"
      columns={columns}
      rows={filtered}
      rowKey={(r, i) => rowId(r) ?? `${r.code}-${i}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.name} trailing={statusBadge(r)} />
          <MobileCardRow label={t('Code')} value={<span dir="ltr" className="font-mono">{r.code}</span>} />
          <MobileCardRow label={t('Calibration due')} value={<span dir="ltr">{r.calibrationDue ?? '—'}</span>} />
          {r.holderTechnicianName ? <MobileCardRow label={t('Held by')} value={r.holderTechnicianName} /> : null}
          {actions(r)}
        </>
      )}
      empty={
        <EmptyState
          icon="Wrench"
          title={(rows.length === 0 ? t('No tools found') : t('No tools match the search'))}
          description={rows.length === 0 ? t('Add your first tool to get started') : undefined}
        />
      }
    />
  )

  const modals = (
    <>
      <ToolFormModal open={creating} onClose={() => setCreating(false)} />
      <ToolFormModal open={Boolean(editing)} onClose={() => setEditing(null)} existingRecord={editing ?? undefined} />
      <CheckoutModal tool={moving} onClose={() => setMoving(null)} />
      <RequestModal tool={asking} onClose={() => setAsking(null)} />
      <ServiceModal tool={servicing} onClose={() => setServicing(null)} />
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Wrench" title={t('Tools Management')} subtitle={t('Manage tools and equipment inventory')} />
        {addButton}
        {modals}
        {totals}
        {search}
        {table}
        {adminRemainderApi ? <LateReturns /> : null}
        {adminRemainderApi ? <ServiceDue onRecord={recordService} /> : null}
        {adminRemainderApi ? <RequestQueue /> : null}
        {adminRemainderApi ? <CheckoutLog /> : null}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="Wrench" title={t('Tools Management')} subtitle={t('Manage tools and equipment inventory')} />
        {addButton}
      </div>
      {modals}
      {totals}
      <div className="max-w-sm">{search}</div>
      {table}
      <div className="grid gap-4 lg:grid-cols-2">
        {adminRemainderApi ? <LateReturns /> : null}
        {adminRemainderApi ? <ServiceDue onRecord={recordService} /> : null}
      </div>
      {adminRemainderApi ? <RequestQueue /> : null}
      {adminRemainderApi ? <CheckoutLog /> : null}
    </div>
  )
}
