import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { JobPartRequestWarnings } from '@contract'
import { partRequestDescriptionMatches } from '@contract/rules/inventory'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, ReadOnlyNotice, TableSkeleton } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { partRequestsApi, type PartRequest } from '@/data/repository'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { bilingualReason } from '@/lib/refusal-text'
import { partsFlowHrefs } from '../network/parts-flow'
import { NotConfiguredNotice, writeErrorMessage } from '../portals/portal-live'
import { PART_REQUEST_LABEL } from '../portals/technician/part-request-status'

/** Technician part requests — the approver's and the storekeeper's side
 *  (GL-05, `GET/POST /part-requests`).
 *
 *  A technician asks for more parts on a job from their portal. Here:
 *
 *  - a person whose role the organization lists under D-096 approves or
 *    declines a request (a decline needs a note, which the technician reads);
 *    nobody may decide their own request, so those rows offer no decision;
 *  - a storekeeper (`inventory:e`) issues an approved request, which books an
 *    `out` movement in the inventory ledger and reduces on-hand stock.
 *
 *  While D-096 is unset the queue says so and offers no decision, rather than
 *  assuming who approves. With no live API it says that too — a fixture queue
 *  would be requests nobody raised. */
type Dialog =
  | { kind: 'decline'; row: PartRequest }
  | { kind: 'issue'; row: PartRequest }

export function PartRequestsPanel() {
  const { t, rtl } = usePreferences()
  const { can, user } = useSession()
  const queryClient = useQueryClient()
  const live = partRequestsApi !== null
  const visible = can('jobcards', 'v')

  const queue = useQuery({
    queryKey: ['part-requests'],
    queryFn: () => partRequestsApi!.list(),
    enabled: live && visible,
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['part-requests'] })
  const approve = useMutation({ mutationFn: (id: string) => partRequestsApi!.approve(id), onSettled: refresh })
  const decline = useMutation({
    mutationFn: (input: { id: string; note: string }) => partRequestsApi!.decline(input.id, input.note),
    onSuccess: () => setDialog(null),
    onSettled: refresh,
  })
  const issue = useMutation({
    mutationFn: (input: { id: string; partId?: string }) => partRequestsApi!.issue(input.id, input.partId),
    onSuccess: () => {
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['parts'] })
    },
    onSettled: refresh,
  })
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [note, setNote] = useState('')

  if (!visible) return null

  // Stage 1 of the parts flow (`Main.dc.html`, «طلب القطع · Parts request»):
  // the rail sits above the lines so a request is read as the first step
  // towards quotes, an order and the receipt.
  const frame = (body: ReactNode) => (
    <section aria-labelledby="part-requests-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="part-requests-title" className="m-0 font-display text-xl font-bold text-heading">
          <Bilingual en="Technician part requests" inline />
        </h2>
        <p className="m-0 text-sm text-muted">{t('Approve requests for more parts on a job, then issue them from stock.')}</p>
      </div>
      <WorkflowStepper flow="parts" current="Parts request" hrefs={partsFlowHrefs()} className="px-4 py-3" />
      {body}
    </section>
  )
  const panel = (body: ReactNode) => frame(<Card padded>{body}</Card>)

  if (!live) return panel(<ReadOnlyNotice message={t('Part requests need a live server')} />)
  if (queue.isError) return panel(<ErrorState onRetry={() => void queue.refetch()} />)
  if (queue.isLoading || !queue.data) return panel(<TableSkeleton rows={3} cols={5} />)

  const { approval, canIssue } = queue.data
  const open = queue.data.rows.filter((row) => row.status === 'requested' || row.status === 'approved')
  const busy = approve.isPending || decline.isPending || issue.isPending
  const closeDialog = () => {
    setDialog(null)
    decline.reset()
    issue.reset()
  }

  return frame(
    <div className="flex flex-col gap-4">
      {approval.configured ? null : <NotConfiguredNotice title={t('Who approves part requests')} decision={approval.decision} />}
      {approve.isError ? (
        <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
          {bilingualReason(approve.error, rtl) ??
            writeErrorMessage(approve.error, t('The request could not be approved.'))}
        </p>
      ) : null}

      {open.length === 0 ? (
        <Card padded>
          <EmptyState icon="ClipboardList" title={t('No open part requests')} description={t('Requests technicians raise on their jobs appear here.')} />
        </Card>
      ) : (
        <RequestLines
          rows={open}
          withStock={can('inventory', 'v')}
          actions={(row) => {
            const own = user?.id === row.requestedBy
            const mayDecide = approval.canDecide && !own
            const mayApprove = mayDecide && row.status === 'requested'
            const mayIssue = row.status === 'approved' && canIssue
            return (
              <div className="flex flex-col gap-1">
                <RequestWarnings warnings={queue.data.warnings?.[row.id]} />
                <div className="flex flex-wrap gap-2">
                  {mayApprove ? (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => approve.mutate(row.id)}>
                      <Icon name="CheckCircle" size={14} />
                      {t('Approve')}
                    </Button>
                  ) : null}
                  {mayIssue ? (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => setDialog({ kind: 'issue', row })}>
                      <Icon name="Package" size={14} />
                      {t('Issue from stock')}
                    </Button>
                  ) : null}
                  {mayDecide ? (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => { setNote(''); setDialog({ kind: 'decline', row }) }}>
                      <Icon name="CircleX" size={14} />
                      {t('Decline')}
                    </Button>
                  ) : null}
                </div>
                {own && row.status === 'requested' ? (
                  <p className="m-0 text-[12px] text-muted">{t('You raised this request, so someone else must decide it.')}</p>
                ) : null}
              </div>
            )
          }}
        />
      )}

      <Modal
        open={dialog?.kind === 'decline'}
        onClose={closeDialog}
        title="Decline part request"
        icon="CircleX"
        destructive
        footer={
          <>
            <Button variant="outline" onClick={closeDialog}>
              {t('Cancel')}
            </Button>
            <Button
              disabled={note.trim().length === 0 || decline.isPending}
              onClick={() => { if (dialog) decline.mutate({ id: dialog.row.id, note: note.trim() }) }}
            >
              {t('Decline')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="pr-decline-note" className="text-[12.5px] font-semibold text-heading">
            {t('Reason')}
          </label>
          <Textarea id="pr-decline-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          {decline.isError ? (
            <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
              {writeErrorMessage(decline.error, t('The request could not be declined.'))}
            </p>
          ) : null}
        </div>
      </Modal>

      {dialog?.kind === 'issue' ? (
        <IssueDialog
          key={dialog.row.id}
          row={dialog.row}
          warnings={queue.data.warnings?.[dialog.row.id]}
          onClose={closeDialog}
          onIssue={(partId) => issue.mutate({ id: dialog.row.id, partId })}
          pending={issue.isPending}
          error={issue.error}
        />
      ) : null}
    </div>,
  )
}

/** What to know before approving or issuing: the job has no approved estimate,
 *  or it already has another open or issued request for this SKU. Both warn;
 *  neither stops the action. */
function RequestWarnings({ warnings }: { warnings?: JobPartRequestWarnings }) {
  const { t } = usePreferences()
  if (!warnings || (!warnings.noApprovedEstimate && warnings.duplicateCodes.length === 0)) return null
  return (
    <div role="status" className="mb-1 flex flex-col gap-1 text-[12px] font-medium text-salis-orange-ink">
      {warnings.noApprovedEstimate ? (
        <p className="m-0 flex items-start gap-1.5">
          <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
          {t('This job has no approved estimate, so this part may go unbilled.')}
        </p>
      ) : null}
      {warnings.duplicateCodes.length > 0 ? (
        <p className="m-0 flex items-start gap-1.5">
          <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
          <span>
            {t('This job already has another request for the same part:')}{' '}
            <span dir="ltr" className="font-mono">{warnings.duplicateCodes.join(', ')}</span>
          </span>
        </p>
      ) : null}
    </div>
  )
}

/** What the storekeeper sees when issuing one approved request.
 *
 *  A request that names its part carries the SKU the catalogue holds, so the
 *  field is fixed: the storekeeper does not choose a different shelf for it.
 *  One that recorded the part itself follows it through a rename. For an older
 *  one with only words and a SKU, when the catalogue's own name for that SKU does not match the request's
 *  wording (RP10 — "Air filter" carrying the brake-pad SKU), nothing is issued:
 *  the dialog says so and the button stays off, because only declining it and
 *  raising it again says which part was meant.
 *  The server refuses the same case, so a stale or edited page cannot book it.
 *  A request with no SKU still needs the part named here. */
function IssueDialog({
  row,
  warnings,
  onClose,
  onIssue,
  pending,
  error,
}: {
  row: PartRequest
  warnings?: JobPartRequestWarnings
  onClose: () => void
  onIssue: (partId?: string) => void
  pending: boolean
  error: Error | null
}) {
  const { t } = usePreferences()
  const parts = useWholeCollection('parts')
  const [partRef, setPartRef] = useState('')
  const named = Boolean(row.partId ?? row.partSku)
  const namedPart = requestedPart(row, parts.data ?? [])
  const mismatch = namedPart !== undefined && namesAnotherPart(row, namedPart)
  const ready = named ? !mismatch : partRef.trim().length > 0
  const submit = () => {
    if (!ready || pending) return
    onIssue(row.partId ?? row.partSku ?? partRef.trim())
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Issue part from stock"
      icon="Package"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!ready || pending} onClick={submit}>
            {t('Issue from stock')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1">
        <p className="m-0 mb-2 text-[13px] text-body">
          {row.description} × {row.qty}
        </p>
        <RequestWarnings warnings={warnings} />
        {mismatch ? (
          <p role="alert" className="m-0 mb-2 text-[12.5px] font-medium text-salis-orange-ink">
            {t('This request describes a different part from the SKU it carries, so it cannot be issued. Decline it and raise it again for the right part.')}
          </p>
        ) : null}
        <label htmlFor="pr-issue-part" className="text-[12.5px] font-semibold text-heading">
          {t('Part SKU')}
        </label>
        <Input
          id="pr-issue-part"
          inputSize="md"
          dir="ltr"
          maxLength={64}
          value={named ? (namedPart?.sku ?? row.partSku ?? '') : partRef}
          readOnly={named}
          onChange={(e) => { if (!named) setPartRef(e.target.value) }}
        />
        {namedPart && !mismatch ? <p className="m-0 mt-1 text-[12.5px] font-semibold text-heading">{namedPart.name}</p> : null}
        <p className="m-0 mt-1 text-[12px] text-muted">{t('Issuing books a stock-out movement and reduces on-hand stock.')}</p>
        {error ? (
          <p role="alert" className="m-0 mt-1 text-[12.5px] font-medium text-salis-orange-ink">
            {writeErrorMessage(error, t('The part could not be issued.'))}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

/** Request status → chip tone (MASTER §2): a technician's request waiting on
 *  a decision is attention, approved is under way, issued is finished. */
const REQUEST_TONE: Record<PartRequest['status'], StatusTone> = {
  requested: 'attention',
  approved: 'progress',
  declined: 'neutral',
  issued: 'done',
}

type Part = RowOf<'parts'>

/** The catalogue part a request is for: the one it recorded, or for an older
 *  request the one carrying its SKU. */
function requestedPart(row: PartRequest, catalogue: readonly Part[]): Part | undefined {
  if (row.partId) return catalogue.find((part) => part._id === row.partId)
  const sku = row.partSku?.trim().toUpperCase()
  return sku ? catalogue.find((part) => part.sku.trim().toUpperCase() === sku) : undefined
}

/** RP10: an older request whose wording names another part than its SKU does.
 *  One that recorded its part cannot be in doubt, whatever the part is called now. */
const namesAnotherPart = (row: PartRequest, part: Part): boolean =>
  !row.partId && !partRequestDescriptionMatches(row.description, part.name)

/** Where a requested line stands against the catalogue's unreserved stock. */
type StockState = 'in_stock' | 'short' | 'mismatch' | 'unmatched'

const STOCK_LABEL: Record<StockState, string> = {
  in_stock: 'In stock',
  short: 'Short in stock',
  mismatch: 'Description and SKU disagree',
  unmatched: 'No catalogue stock figure',
}

/** The line's stock state and, when the catalogue carries one, its sell
 *  price for the requested quantity. A line with no SKU, a SKU the catalogue
 *  does not carry, or a part read without its stock figure is `unmatched`. */
function stockOf(row: PartRequest, catalogue: readonly Part[]): { state: StockState; priceHalalas?: number } {
  const part = requestedPart(row, catalogue)
  const priceHalalas = part?.priceHalalas == null ? undefined : part.priceHalalas * row.qty
  if (!part || part.available === undefined) return { state: 'unmatched', priceHalalas }
  /* A row whose wording names another part than the SKU it carries (RP10) is
   * neither in stock nor short: it cannot be issued. */
  if (namesAnotherPart(row, part)) return { state: 'mismatch', priceHalalas }
  return { state: part.available >= row.qty ? 'in_stock' : 'short', priceHalalas }
}

/** The open lines (`Main.dc.html` «بنود القطع») beside the two summary cards
 *  «فحص المخزون» and «المجموع التقديري».
 *
 *  Stock and price come from the parts catalogue (`GET /parts`), matched on
 *  the SKU the technician gave: `available` is on-hand less reserved, and the
 *  price is the catalogue sell price before VAT. A line without a SKU, or one
 *  the catalogue does not carry, is counted as unmatched and left unpriced
 *  rather than guessed. Without `inventory:v` the catalogue is not read and
 *  the lines show without either. */
function RequestLines({
  rows,
  withStock,
  actions,
}: {
  rows: readonly PartRequest[]
  withStock: boolean
  actions: (row: PartRequest) => ReactNode
}) {
  return withStock ? <StockedLines rows={rows} actions={actions} /> : <LinesTable rows={rows} actions={actions} catalogue={null} />
}

function StockedLines({ rows, actions }: { rows: readonly PartRequest[]; actions: (row: PartRequest) => ReactNode }) {
  const { t } = usePreferences()
  const parts = useWholeCollection('parts')
  return (
    <div className="flex flex-wrap gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col">
        <LinesTable rows={rows} actions={actions} catalogue={parts.data ?? null} />
      </div>
      <aside aria-label={t('Summary')} className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
        <StockSummary rows={rows} catalogue={parts.data ?? []} loading={parts.isLoading} failed={parts.isError} onRetry={() => void parts.refetch()} />
      </aside>
    </div>
  )
}

function LinesTable({
  rows,
  actions,
  catalogue,
}: {
  rows: readonly PartRequest[]
  actions: (row: PartRequest) => ReactNode
  /** Null while the catalogue is unread or not readable by this role. */
  catalogue: readonly Part[] | null
}) {
  const { t } = usePreferences()
  const showPrice = !useSession().fieldHidden('Estimate prices')
  const stockCell = (row: PartRequest) => {
    if (!catalogue) return <span className="text-muted">—</span>
    const { state } = stockOf(row, catalogue)
    return state === 'in_stock' ? (
      <StatusChip tone="progress">{t(STOCK_LABEL.in_stock)}</StatusChip>
    ) : state === 'short' ? (
      <StatusChip tone="attention">{t(STOCK_LABEL.short)}</StatusChip>
    ) : state === 'mismatch' ? (
      <StatusChip tone="attention">{t(STOCK_LABEL.mismatch)}</StatusChip>
    ) : (
      <span className="text-[13px] text-muted">{t(STOCK_LABEL.unmatched)}</span>
    )
  }
  const priceCell = (row: PartRequest) => {
    const price = catalogue ? stockOf(row, catalogue).priceHalalas : undefined
    return price === undefined ? <span className="text-muted">—</span> : <Money halalas={price} className="font-semibold text-heading" />
  }
  const partCell = (row: PartRequest) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-semibold text-heading">{row.description}</span>
      {row.partSku ? <MonoId id={row.partSku} className="text-xs" /> : null}
      <span className="text-[12px] text-muted">
        {t('Requested by technician')}: {row.technicianName} · {row.reason}
      </span>
    </div>
  )
  const statusChip = (row: PartRequest) => <StatusChip tone={REQUEST_TONE[row.status]}>{t(PART_REQUEST_LABEL[row.status])}</StatusChip>

  const columns: Column<PartRequest>[] = [
    { header: 'Part', cell: partCell },
    {
      header: 'Job card',
      cell: (row) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <MonoId id={row.jobCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCode)}`} />
          {row.vehicle ? <span className="text-[12px] text-muted">{row.vehicle}</span> : null}
        </div>
      ),
    },
    { header: 'Qty', cell: (row) => <span dir="ltr" className="font-mono">{row.qty}</span>, align: 'end' },
    { header: 'Stock', cell: stockCell },
    ...(showPrice ? [{ header: 'Price', cell: priceCell, align: 'end' as const }] : []),
    { header: 'Status', cell: statusChip },
    { header: 'Action', cell: actions },
  ]

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader
        icon="ClipboardList"
        title={<Bilingual en="Part lines" inline />}
        action={
          <span className="text-[13px] text-muted">
            <span dir="ltr" className="font-mono font-semibold text-heading">{rows.length}</span> {t('open')}
          </span>
        }
      />
      <DataTable
        caption="Open technician part requests"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        minWidth={980}
        mobileCard={(row) => (
          <>
            <MobileCardHeader title={row.description} trailing={statusChip(row)} />
            {row.partSku ? <MonoId id={row.partSku} className="text-xs" /> : null}
            <p className="m-0 text-[13px] text-muted">
              {t('Requested by technician')}: {row.technicianName} · {row.reason}
            </p>
            <MobileCardRow label="Job card">
              <MonoId id={row.jobCode} />
            </MobileCardRow>
            <MobileCardRow label="Qty">
              <span dir="ltr" className="font-mono">{row.qty}</span>
            </MobileCardRow>
            <MobileCardRow label="Stock">{stockCell(row)}</MobileCardRow>
            {showPrice ? <MobileCardRow label="Price">{priceCell(row)}</MobileCardRow> : null}
            {actions(row)}
          </>
        )}
      />
    </Card>
  )
}

/** «فحص المخزون · Stock check» and «المجموع التقديري · Estimated total». The
 *  total covers only the lines the catalogue prices, and says how many it
 *  left out, so a partial figure never reads as the whole. */
function StockSummary({
  rows,
  catalogue,
  loading,
  failed,
  onRetry,
}: {
  rows: readonly PartRequest[]
  catalogue: readonly Part[]
  loading: boolean
  failed: boolean
  onRetry: () => void
}) {
  const { t } = usePreferences()
  const showPrice = !useSession().fieldHidden('Estimate prices')
  if (failed) {
    return (
      <Card padded>
        <ErrorState title={t("Couldn't load the parts catalogue")} onRetry={onRetry} />
      </Card>
    )
  }
  const counts: Record<StockState, number> = { in_stock: 0, short: 0, mismatch: 0, unmatched: 0 }
  let total = 0
  let priced = 0
  for (const row of rows) {
    const { state, priceHalalas } = stockOf(row, catalogue)
    counts[state] += 1
    if (priceHalalas !== undefined) {
      total += priceHalalas
      priced += 1
    }
  }
  const value = (n: number) => (loading ? '—' : <span dir="ltr" className="font-mono font-semibold text-heading">{n}</span>)
  return (
    <>
      <Card padded className="flex flex-col gap-3" aria-busy={loading || undefined}>
        <CardHeader icon="PackageSearch" title={<Bilingual en="Stock check" inline />} />
        <dl className="m-0 flex flex-col gap-2 text-sm">
          {(['in_stock', 'short', 'mismatch', 'unmatched'] as const).map((state) => (
            <div key={state} className="flex items-baseline justify-between gap-3">
              <dt className="text-body">{t(STOCK_LABEL[state])}</dt>
              <dd className="m-0">{value(counts[state])}</dd>
            </div>
          ))}
        </dl>
        <p className="m-0 border-t border-border pt-2 text-xs text-muted">{t('Available is on-hand stock less what is already reserved.')}</p>
      </Card>
      {showPrice ? <Card padded tint="blue" className="flex flex-col gap-3">
        <CardHeader icon="Calculator" title={<Bilingual en="Estimated total" inline />} />
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="text-blue-ink">{t('Priced lines')}</span>
          {loading || priced === 0 ? '—' : <Money halalas={total} className="text-lg font-semibold text-heading" />}
        </div>
        <p className="m-0 text-xs text-body">
          {t('Catalogue sell prices before VAT.')}{' '}
          {loading ? null : (
            <>
              <span dir="ltr" className="font-mono">{rows.length - priced}</span> {t('lines without a catalogue price are not included.')}
            </>
          )}
        </p>
      </Card> : null}
    </>
  )
}
