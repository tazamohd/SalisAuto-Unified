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
import { adminRemainderApi, RepositoryError, type WorkshopToolSummary } from '@/data/repository'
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
 *  API they are replaced by a note saying so. */
type Tool = RowOf<'workshopTools'>

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(TOOL_CATEGORY_OPTIONS.map((o) => [o.value, o.label]))
const STATUS_LABEL: Record<string, string> = {
  available: 'Available',
  checked_out: 'Checked out',
  maintenance: 'Maintenance',
  retired: 'Retired',
}
const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  available: ['var(--tint-blue)', 'var(--salis-blue)'],
  checked_out: ['var(--tint-orange)', 'var(--salis-orange)'],
  maintenance: ['var(--tint-navy)', 'var(--salis-navy)'],
  retired: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function useToolSummary() {
  return useQuery<WorkshopToolSummary>({
    queryKey: ['workshop-tools', 'summary'],
    queryFn: () => adminRemainderApi!.toolSummary(),
    enabled: adminRemainderApi !== null,
  })
}

function CheckoutModal({ tool, onClose }: { tool: Tool | null; onClose: () => void }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReadRoster = can('technicians', 'v')
  const toast = useToast()
  const client = useQueryClient()
  const ids = { tech: useId(), note: useId() }
  const [technicianId, setTechnicianId] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const returning = tool?.status === 'checked_out'

  const close = () => {
    if (pending) return
    setTechnicianId('')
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
      else await adminRemainderApi.checkoutTool(id, { technicianId, ...(note ? { note } : {}) })
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.all('workshopTools') }),
        client.invalidateQueries({ queryKey: queryKeys.all('workshopToolCheckouts') }),
        client.invalidateQueries({ queryKey: ['workshop-tools', 'summary'] }),
      ])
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
          <p className="m-0 text-[13px] text-muted">
            {t('Held by')} {tool?.holderTechnicianName ?? '—'}
          </p>
        ) : mayReadRoster ? (
          <TechnicianSelect id={ids.tech} value={technicianId} onChange={setTechnicianId} />
        ) : (
          <p className="m-0 text-[12.5px] text-salis-orange">
            {t('Your role cannot read the technician roster, so it cannot choose who takes the tool.')}
          </p>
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

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.name, r.serialNumber ?? '', r.location ?? ''].some((v) => v.toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const stats: Stat[] = summary.data
    ? [
        { label: 'Tools', value: summary.data.tools, caption: 'In the register', highlight: true },
        { label: 'Checked out', value: summary.data.byStatus.checkedOut, caption: 'Held by a technician', tone: 'info' },
        { label: 'Calibration overdue', value: summary.data.calibration.overdue, caption: 'Past the due date', tone: 'warning' },
        { label: 'Calibration due soon', value: summary.data.calibration.dueSoon, caption: 'Within 30 days' },
      ]
    : []

  const statusBadge = (r: Tool) => {
    const [bg, fg] = STATUS_PALETTE[r.status] ?? STATUS_PALETTE.available
    return <Badge background={bg} color={fg}>{t(STATUS_LABEL[r.status] ?? r.status)}</Badge>
  }

  const actions = (r: Tool) =>
    mayEdit ? (
      <div className="flex items-center gap-2">
        {r.status === 'available' || r.status === 'checked_out' ? (
          <Button size="sm" variant="subtle" onClick={() => setMoving(r)} disabled={!adminRemainderApi}>
            <Icon name={r.status === 'checked_out' ? 'ArrowDownLeft' : 'LogOut'} size={13} />
            {(r.status === 'checked_out' ? t('Return') : t('Check out'))}
          </Button>
        ) : null}
        <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={t('Edit tool')}>
          <Icon name="Pencil" size={13} />
        </Button>
      </div>
    ) : null

  const columns: Column<Tool>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Name', cell: (r) => r.name },
    { header: 'Category', cell: (r) => t(CATEGORY_LABEL[r.category] ?? r.category) },
    { header: 'Location', cell: (r) => r.location ?? '—' },
    { header: 'Issued to', cell: (r) => r.assignedTechnicianName ?? '—' },
    { header: 'Calibration due', cell: (r) => <span dir="ltr" className="text-muted">{r.calibrationDue ?? '—'}</span> },
    {
      header: 'Status',
      cell: (r) => (
        <span className="flex flex-col gap-0.5">
          {statusBadge(r)}
          {r.holderTechnicianName ? <span className="text-[11px] text-muted">{r.holderTechnicianName}</span> : null}
        </span>
      ),
    },
    ...(mayEdit ? [{ header: 'Actions', cell: actions }] : []),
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
      {adminRemainderApi ? <CheckoutLog /> : null}
    </div>
  )
}
