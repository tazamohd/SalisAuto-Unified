import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PartsRequest, PartsRequestLine, SupplierQuote } from '@contract'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Alert } from '@/components/ui/Alert'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { partsFlowApi, RepositoryError } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import {
  LineChip,
  PARTS_STEP_LABELS,
  PARTS_STEP_ORDER,
  PartsFlowUnavailable,
  ReadError,
  RefusalAlert,
  partsRefusal,
  useErrorText,
  useTemplate,
} from './partsFlowBits'

/** P1 · Parts desk (`/parts-desk`) — the storekeeper's side of one parts
 *  request (HANDOFF §7, `screens/parts/PartsDesk.html`).
 *
 *  A request belongs to a job card; opened with `?id=` it is that request,
 *  with `?job=` it is the job card's requests, and with neither it lists the
 *  job cards to choose from. A line in stock is reserved when the request is
 *  raised and goes straight to issue; a line that is not goes out to suppliers
 *  for quotes. The parts desk records each supplier's reply (suppliers cannot
 *  submit one yet), and picks one. The server ranks the quotes by a stated
 *  rule and the screen shows that ranking as a suggestion only: nothing is
 *  chosen until the storekeeper presses «اختيار · Choose».
 *
 *  «إرسال للعميل للموافقة · Send to customer for approval» is refused by the
 *  server while the tenant's parts markup is unset or a line has no chosen
 *  quote; the refusal is shown in the server's words, in both languages, as a
 *  blocking state. The customer sees sale prices only; supplier cost is shown
 *  here, to staff, and nowhere the customer can reach. */

export function PartsDesk() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const job = params.get('job')
  if (!partsFlowApi) return <PartsFlowUnavailable />
  if (id) return <RequestView requestId={id} />
  if (job) return <JobRequests jobCardId={job} />
  return <JobPicker />
}

/* ─────────────────────────────────────────────────────────── choosing */

function JobPicker() {
  const { t } = usePreferences()
  const jobs = useCollection('jobs', { pageSize: 50 })
  const rows = (jobs.data ?? []).filter((row) => typeof row._id === 'string')
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Parts desk" titleEn="Parts desk" subtitle="Choose the job card whose parts you are handling." />
      <Card padded className="flex flex-col gap-3">
        {jobs.isLoading ? (
          <Loading label="Loading job cards" />
        ) : jobs.isError ? (
          <ReadError error={jobs.error} onRetry={() => void jobs.refetch()} title="Couldn't load the job cards" />
        ) : rows.length === 0 ? (
          <EmptyState icon="Wrench" title="No job cards" description="Job cards appear here once the workshop has opened one." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Job cards')}>
            {rows.map((row) => (
              <li key={String(row._id)}>
                <Link
                  to={`/parts-desk?job=${encodeURIComponent(String(row._id))}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <MonoId id={String(row.id ?? row._id)} />
                  <span className="text-sm text-body">{String(row.veh ?? '')}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function JobRequests({ jobCardId }: { jobCardId: string }) {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['parts-requests', 'job', jobCardId],
    queryFn: () => partsFlowApi!.requestsForJob(jobCardId),
  })
  if (query.isLoading) return <Loading label="Loading the parts request" />
  if (query.isError) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the parts request" />
  }
  const rows = query.data?.rows ?? []
  if (rows.length === 0) return <NewRequest jobCardId={jobCardId} />
  if (rows.length === 1) return <RequestView requestId={rows[0]!.id} initial={rows[0]!} />
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Parts desk" titleEn="Parts desk" subtitle="This job card has more than one parts request." />
      <Card padded>
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Parts requests')}>
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                to={`/parts-desk?id=${encodeURIComponent(row.id)}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-border px-4 py-3 no-underline hover:bg-row-hover"
              >
                <MonoId id={row.code} />
                <span className="text-sm text-muted">{row.vehicleLabel ?? ''}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

/* ──────────────────────────────────────────────────── raising a request */

interface DraftLine {
  partSku: string
  description: string
  qty: string
}

function NewRequest({ jobCardId }: { jobCardId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const [reason, setReason] = useState('')
  const [rework, setRework] = useState(false)
  const [lines, setLines] = useState<DraftLine[]>([{ partSku: '', description: '', qty: '1' }])
  const [error, setError] = useState<unknown>(null)
  const create = useMutation({
    mutationFn: () =>
      partsFlowApi!.createRequest({
        jobCardId,
        reason: reason.trim(),
        rework,
        lines: lines.map((line) => ({
          partSku: line.partSku.trim(),
          description: line.description.trim(),
          qty: Number(line.qty),
        })),
      }),
    onSuccess: () => {
      setError(null)
      toast.show({ title: t('Parts request created') })
      void client.invalidateQueries({ queryKey: ['parts-requests', 'job', jobCardId] })
    },
    onError: setError,
  })
  const complete =
    reason.trim() !== '' &&
    lines.every((line) => line.partSku.trim() !== '' && line.description.trim() !== '' && Number.isInteger(Number(line.qty)) && Number(line.qty) >= 1)
  const patch = (index: number, change: Partial<DraftLine>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...change } : line)))
  const refusal = partsRefusal(error)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Parts desk"
        titleEn="Parts desk"
        subtitle="This job card has no parts request yet. Raise one and stock is checked automatically."
      />
      <Card padded>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (complete) create.mutate()
          }}
        >
          {refusal ? <RefusalAlert kind={refusal.kind} messages={refusal.messages} /> : null}
          {error && !refusal ? (
            <Alert variant="error" title={t("Couldn't raise the request")}>
              {errorText(error)}
            </Alert>
          ) : null}
          <label className="flex flex-col gap-1">
            <BiLabel label="Why the parts are needed" size="sm" />
            <Textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2">
            <input type="checkbox" className="size-11 shrink-0" checked={rework} onChange={(event) => setRework(event.target.checked)} />
            <BiLabel label="Parts for rework · never billed" size="sm" />
          </label>
          {lines.map((line, index) => (
            <fieldset key={index} className="m-0 grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_2fr_6rem_auto]">
              <legend className="px-1 text-xs text-muted">
                {t('Part')} {index + 1}
              </legend>
              <label className="flex flex-col gap-1">
                <BiLabel label="Part number" size="sm" />
                <Input dir="ltr" className="font-mono" value={line.partSku} onChange={(event) => patch(index, { partSku: event.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <BiLabel label="Part description" size="sm" />
                <Input value={line.description} onChange={(event) => patch(index, { description: event.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <BiLabel label="Quantity" size="sm" />
                <Input dir="ltr" inputMode="numeric" value={line.qty} onChange={(event) => patch(index, { qty: event.target.value })} />
              </label>
              {lines.length > 1 ? (
                <Button variant="ghost" className="self-end" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                  {t('Remove')}
                </Button>
              ) : null}
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setLines((current) => [...current, { partSku: '', description: '', qty: '1' }])}>
              {t('Add a part')}
            </Button>
            <Button type="submit" loading={create.isPending} disabled={!complete}>
              {t('Raise the parts request')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

/* ─────────────────────────────────────────────────────── the request */

function etaText(days: number, t: (key: string) => string): string {
  if (days === 0) return t('Same day')
  if (days === 1) return t('Next day')
  return `${days} ${t('days')}`
}

function RequestView({ requestId, initial }: { requestId: string; initial?: PartsRequest }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const key = useMemo(() => ['parts-request', requestId] as const, [requestId])
  const query = useQuery({ queryKey: key, queryFn: () => partsFlowApi!.getRequest(requestId), initialData: initial })
  const [chosenLineId, setChosenLineId] = useState<string | null>(null)
  const [sendError, setSendError] = useState<unknown>(null)

  const send = useMutation({
    mutationFn: () => partsFlowApi!.sendToCustomer(requestId),
    onSuccess: (sent) => {
      setSendError(null)
      client.setQueryData(key, sent)
      toast.show({ title: t('Sent to the customer for approval') })
    },
    onError: setSendError,
  })

  const request = query.data
  if (query.isLoading && !request) return <Loading label="Loading the parts request" />
  if (query.isError && !request) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the parts request" />
  }
  if (!request) return null

  const selected = request.lines.find((line) => line.id === chosenLineId) ?? request.lines.find((line) => line.state === 'rfq') ?? null
  const refusal = partsRefusal(sendError)
  const sendable = request.status === 'open'
  const stepLabels = PARTS_STEP_ORDER.map((step) => PARTS_STEP_LABELS[step])

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Parts request"
        titleEn="Parts request"
        breadcrumb={[{ label: 'Parts requests', to: '/parts-desk' }, { label: request.code, code: true }]}
        meta={[
          { label: 'Request', value: request.code, code: true },
          { label: 'Job card', value: request.jobCode, code: true },
          ...(request.vehicleLabel ? [{ label: 'Vehicle', value: request.vehicleLabel }] : []),
        ]}
        secondaryActions={
          <>
            {request.rework ? (
              <StatusChip variant="attention" icon={<Icon name="RotateCcw" size={12} />}>
                {t('Rework · never billed')}
              </StatusChip>
            ) : null}
            {request.status === 'customer_approved' ? (
              <Link
                to={`/parts-receiving?request=${encodeURIComponent(request.id)}`}
                className="inline-flex h-11 items-center rounded-md border border-border bg-card px-5 text-sm font-semibold text-link no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
              >
                <BiLabel label="Receive and issue" size="sm" inline />
              </Link>
            ) : null}
            <Button variant="secondary" icon="Printer" onClick={() => window.print()}>
              <BiLabel label="Print" size="sm" inline />
            </Button>
          </>
        }
        primaryAction={
          sendable ? (
            <Button icon="Send" loading={send.isPending} onClick={() => send.mutate()}>
              <BiLabel label="Send to customer for approval" size="sm" inline />
            </Button>
          ) : (
            <StatusChip variant={request.status === 'customer_rejected' ? 'attention' : 'positive'}>
              {t(
                request.status === 'sent_to_customer'
                  ? 'Waiting for the customer'
                  : request.status === 'customer_approved'
                    ? 'Approved by the customer'
                    : 'Rejected by the customer',
              )}
            </StatusChip>
          )
        }
      />

      {refusal ? (
        <RefusalAlert kind={refusal.kind} messages={refusal.messages}>
          {refusal.kind === 'markupUnset' ? (
            <p className="m-0 mt-2">
              <Link to="/settings" className="inline-flex min-h-11 items-center font-semibold text-link">
                {t('Open settings')}
              </Link>
            </p>
          ) : null}
        </RefusalAlert>
      ) : sendError ? (
        <Alert variant="error" title={t("Couldn't send the request")}>
          {sendError instanceof RepositoryError ? sendError.message : t('The request failed.')}
        </Alert>
      ) : null}

      {request.sentAt && request.priceValidUntil ? (
        <Card padded dense className="flex flex-wrap items-center gap-3 text-sm text-body">
          <BiLabel label="Price valid until" size="sm" />
          <DatePill date={request.priceValidUntil} />
        </Card>
      ) : null}

      <WorkflowStepper
        stages={stepLabels}
        current={PARTS_STEP_LABELS[request.step]}
        label="Parts request steps"
      />

      <LinesCard request={request} selectedId={selected?.id ?? null} onSelect={setChosenLineId} />

      {selected && (selected.state === 'rfq' || selected.state === 'picked') ? (
        <QuotesCard request={request} line={selected} />
      ) : null}
    </div>
  )
}

/* ───────────────────────────────────────────────────── requested parts */

function LinesCard({
  request,
  selectedId,
  onSelect,
}: {
  request: PartsRequest
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const { t } = usePreferences()
  const columns: readonly Column<PartsRequestLine>[] = [
    {
      header: 'Part',
      key: 'part',
      cell: (line) => (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold text-heading">{line.description}</span>
        </div>
      ),
    },
    { header: 'Part number', key: 'sku', code: true, cell: (line) => line.partSku },
    { header: 'Quantity', key: 'qty', numeric: true, cell: (line) => line.qty },
    { header: 'On hand', key: 'onHand', numeric: true, cell: (line) => line.onHandAtRequest },
    {
      header: 'Status',
      key: 'status',
      cell: (line) => <LineChip state={line.state} quoteCount={line.rfq?.quotes.length ?? 0} />,
    },
    {
      header: 'Unit sale price',
      key: 'price',
      numeric: true,
      cell: (line) =>
        line.saleUnitHalalas === null ? (
          <span className="text-sm text-muted">{t('After the supplier is chosen')}</span>
        ) : (
          <Money halalas={line.saleUnitHalalas} className="text-sm text-body" />
        ),
    },
    {
      header: 'Quotes',
      key: 'open',
      cell: (line) =>
        line.state === 'rfq' || line.state === 'picked' ? (
          <Button
            variant={line.id === selectedId ? 'subtle' : 'secondary'}
            aria-pressed={line.id === selectedId}
            aria-label={`${t('Show quotes for')} ${line.description}`}
            onClick={() => onSelect(line.id)}
          >
            {t('Quotes')}
          </Button>
        ) : null,
    },
  ]
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-5">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <BiLabel label="Requested parts" size="md" inline /> · <span dir="ltr">{request.lines.length}</span>
        </h2>
        <span className="text-xs text-muted">{t('Stock is checked automatically when the request is raised.')}</span>
      </div>
      <DataTable
        caption="Requested parts"
        columns={columns}
        rows={request.lines}
        rowKey={(line) => line.id}
        minWidth={760}
        empty={<EmptyState icon="Package" title="No parts on this request" description="A parts request needs at least one line." />}
      />
    </Card>
  )
}

/* ────────────────────────────────────────────────────── supplier quotes */

function QuotesCard({ request, line }: { request: PartsRequest; line: PartsRequestLine }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const template = useTemplate()
  const toast = useToast()
  const client = useQueryClient()
  const key = ['parts-request', request.id] as const
  const suppliers = useCollection('suppliers', { pageSize: 200 })
  const nameOf = useMemo(() => {
    const map = new Map<string, string>()
    for (const row of suppliers.data ?? []) {
      if (typeof row._id === 'string') map.set(row._id, String(row.name ?? ''))
    }
    return map
  }, [suppliers.data])
  const [dismissed, setDismissed] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const done = (title: string) => (updated: unknown) => {
    setError(null)
    if (updated && typeof updated === 'object' && 'lines' in updated) client.setQueryData(key, updated)
    else void client.invalidateQueries({ queryKey: key })
    toast.show({ title: t(title) })
  }
  const pick = useMutation({
    mutationFn: (quoteId: string) => partsFlowApi!.pickQuote(line.id, quoteId),
    onSuccess: done('Supplier chosen'),
    onError: setError,
  })

  const rfq = line.rfq
  const suggestion = rfq?.suggestion ?? null
  const suggested = rfq?.quotes.find((quote) => quote.id === suggestion?.quoteId)
  const { rtl } = usePreferences()

  return (
    <Card padded className="flex flex-col gap-4" aria-label={t('Supplier quotes')}>
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <BiLabel label="Supplier quotes" size="md" inline /> · {line.description}
        </h2>
        {rfq ? (
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
            {template('Quote request sent to {n} suppliers', { n: rfq.supplierIds.length })} ·
            <MonoId id={rfq.code} />
          </p>
        ) : null}
      </div>

      {error ? (
        <Alert variant="error" title={t("Couldn't save")}>
          {errorText(error)}
        </Alert>
      ) : null}

      {!rfq ? (
        <AskSuppliers line={line} requestId={request.id} />
      ) : (
        <>
          {suggestion && suggested && !dismissed ? (
            <AiSuggestionCard onDismiss={() => setDismissed(true)}>
              <p className="m-0 font-semibold">
                {t('Suggested')}: {suggested.supplierName}
              </p>
              <p className="m-0 mt-1">{rtl ? suggestion.reasonAr : suggestion.reason}</p>
              <p className="m-0 mt-1 text-sm">{t('Nothing is chosen until you choose a supplier below.')}</p>
            </AiSuggestionCard>
          ) : null}

          {rfq.quotes.length === 0 ? (
            <EmptyState icon="Inbox" title="No quotes yet" description="Record each supplier's reply as it arrives." />
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3" aria-label={t('Supplier quotes')}>
              {rfq.quotes.map((quote) => (
                <QuoteCard
                  key={quote.id}
                  quote={quote}
                  chosen={line.chosenQuoteId === quote.id}
                  suggestion={suggestion?.quoteId === quote.id ? suggestion.label : null}
                  busy={pick.isPending}
                  onChoose={() => pick.mutate(quote.id)}
                />
              ))}
            </ul>
          )}

          <RecordQuote line={line} requestId={request.id} nameOf={nameOf} />
        </>
      )}
    </Card>
  )
}

function QuoteCard({
  quote,
  chosen,
  suggestion,
  busy,
  onChoose,
}: {
  quote: SupplierQuote
  chosen: boolean
  /** The server's fixed label («اقتراح فقط · Suggestion only») when it ranked this quote first. */
  suggestion: string | null
  busy: boolean
  onChoose: () => void
}) {
  const { t } = usePreferences()
  const choose = useBiLabel('Choose')
  const picked = useBiLabel('Chosen')
  return (
    <li
      className={`flex flex-col gap-3 rounded-lg border bg-card p-4 ${chosen ? 'border-2 border-salis-blue' : 'border-border'}`}
      data-chosen={chosen ? 'true' : 'false'}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-heading">{quote.supplierName}</span>
        {suggestion ? <StatusChip variant="positive">{suggestion}</StatusChip> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip variant="neutral">{quote.partKind === 'oem' ? t('OEM') : t('Aftermarket')}</StatusChip>
        <StatusChip variant="neutral">{etaText(quote.etaDays, t)}</StatusChip>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <BiLabel label="Price per unit" size="sm" />
        <Money halalas={quote.unitCostHalalas} className="text-base font-bold text-heading" />
      </div>
      {quote.note ? <p className="m-0 text-sm text-muted">{quote.note}</p> : null}
      <Button
        variant={chosen ? 'subtle' : 'secondary'}
        aria-pressed={chosen}
        loading={busy}
        onClick={onChoose}
        disabled={chosen}
        aria-label={`${chosen ? picked.both : choose.both} · ${quote.supplierName}`}
      >
        <BiLabel label={chosen ? 'Chosen' : 'Choose'} size="sm" inline />
      </Button>
    </li>
  )
}

function AskSuppliers({ line, requestId }: { line: PartsRequestLine; requestId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const suppliers = useCollection('suppliers', { pageSize: 200 })
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState<unknown>(null)
  const rows = (suppliers.data ?? []).filter((row) => typeof row._id === 'string' && row.status !== 'inactive')
  const ask = useMutation({
    mutationFn: () => partsFlowApi!.createRfq(line.id, { supplierIds: [...chosen] }),
    onSuccess: (updated) => {
      client.setQueryData(['parts-request', requestId], updated)
      toast.show({ title: t('Quote request sent') })
    },
    onError: setError,
  })
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-body">{t('Choose the suppliers to ask for a quote on this part.')}</p>
      {suppliers.isLoading ? (
        <Loading label="Loading suppliers" />
      ) : rows.length === 0 ? (
        <EmptyState icon="Building2" title="No suppliers" description="Add a supplier before asking for quotes." />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2" aria-label={t('Suppliers')}>
          {rows.map((row) => {
            const supplierId = String(row._id)
            return (
              <li key={supplierId}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-11 shrink-0"
                    checked={chosen.has(supplierId)}
                    onChange={(event) => {
                      const next = new Set(chosen)
                      if (event.target.checked) next.add(supplierId)
                      else next.delete(supplierId)
                      setChosen(next)
                    }}
                  />
                  <span className="text-sm text-body">{String(row.name ?? '')}</span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
      {error ? (
        <Alert variant="error" title={t("Couldn't send the quote request")}>
          {errorText(error)}
        </Alert>
      ) : null}
      <div>
        <Button loading={ask.isPending} disabled={chosen.size === 0} onClick={() => ask.mutate()}>
          {t('Ask for quotes')}
        </Button>
      </div>
    </div>
  )
}

function RecordQuote({
  line,
  requestId,
  nameOf,
}: {
  line: PartsRequestLine
  requestId: string
  nameOf: ReadonlyMap<string, string>
}) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const rfq = line.rfq!
  const quoted = new Set(rfq.quotes.map((quote) => quote.supplierId))
  const waiting = rfq.supplierIds.filter((supplierId) => !quoted.has(supplierId))
  const [supplierId, setSupplierId] = useState('')
  const [partKind, setPartKind] = useState<'oem' | 'aftermarket'>('oem')
  const [price, setPrice] = useState('')
  const [eta, setEta] = useState('0')
  const [note, setNote] = useState('')
  const [error, setError] = useState<unknown>(null)
  const halalas = toHalalas(price)
  const etaDays = Number(eta)
  const valid = supplierId !== '' && halalas !== null && halalas > 0 && Number.isInteger(etaDays) && etaDays >= 0
  const record = useMutation({
    mutationFn: () =>
      partsFlowApi!.recordQuote(rfq.id, {
        supplierId,
        partKind,
        unitCostHalalas: halalas as number,
        etaDays,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: () => {
      setError(null)
      setSupplierId('')
      setPrice('')
      setNote('')
      void client.invalidateQueries({ queryKey: ['parts-request', requestId] })
      toast.show({ title: t('Quote recorded') })
    },
    onError: setError,
  })
  if (waiting.length === 0) return null
  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) record.mutate()
      }}
      aria-label={t('Record a supplier quote')}
    >
      <h3 className="m-0 text-sm font-semibold text-heading">
        <BiLabel label="Record a supplier quote" size="sm" inline />
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="flex flex-col gap-1">
          <BiLabel label="Supplier" size="sm" />
          <Select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
            <option value="">{t('Choose a supplier')}</option>
            {waiting.map((id) => (
              <option key={id} value={id}>
                {nameOf.get(id) ?? id}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Part type" size="sm" />
          <Select value={partKind} onChange={(event) => setPartKind(event.target.value as 'oem' | 'aftermarket')}>
            <option value="oem">{t('OEM')}</option>
            <option value="aftermarket">{t('Aftermarket')}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Price per unit (SAR)" size="sm" />
          <Input dir="ltr" inputMode="decimal" className="font-mono" value={price} onChange={(event) => setPrice(event.target.value)} invalid={price !== '' && halalas === null} />
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Delivery in days" size="sm" />
          <Input dir="ltr" inputMode="numeric" className="font-mono" value={eta} onChange={(event) => setEta(event.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <BiLabel label="Note" size="sm" />
        <Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
      </label>
      {error ? (
        <Alert variant="error" title={t("Couldn't record the quote")}>
          {errorText(error)}
        </Alert>
      ) : null}
      <div>
        <Button type="submit" variant="secondary" loading={record.isPending} disabled={!valid}>
          {t('Record quote')}
        </Button>
      </div>
    </form>
  )
}
