import { useState } from 'react'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { reorderRuleCreate } from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  procurementInsights,
  RepositoryError,
  type ReorderRuleRow,
  type ReorderStatusRow,
} from '@/data/repository'
import { useCollection, useCreate, useDelete, useUpdate } from '@/data/useCollection'
import { NoWritesNotice, asPatch, serverFieldError } from '@/screens/registry/writes'
import { DateCell, LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'

/** Automated Reordering — also mounted as the feature-map `Parts-Auto-Reorder`
 *  (BLK-013 wave 2). Was an honest gap: nothing recorded which parts should be
 *  reordered automatically, at what point, or how many.
 *
 *  Now it is the `reorderRules` collection — one rule per part, a reorder
 *  point and quantity a person records, an optional preferred supplier, and an
 *  explicit active ⇄ paused lifecycle — read through
 *  `GET /procurement/reorder/status`, which joins each rule to its part's
 *  stock and to any open requisition or purchase order already carrying it.
 *
 *  "Draft requisitions for due parts" runs `POST /procurement/reorder/evaluate`.
 *  It creates **draft** requisitions in the existing procurement model and
 *  nothing else — no submission, no approval, no purchase order, no supplier
 *  contacted — and running it twice creates nothing twice, because the draft
 *  it made is the open requisition the next run finds. The needed-by date on
 *  each draft comes from `procurement.reorderLeadTimeDays` (D-030); unset, the
 *  screen says so and the drafts carry no date rather than a guessed one. */

type StatusQueryKey = readonly ['procurement', 'reorder-status']
const STATUS_KEY: StatusQueryKey = ['procurement', 'reorder-status']

const STANDING: Record<ReorderStatusRow['standing'], { label: string; bg: string; fg: string }> = {
  due: { label: 'Due now', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
  covered: { label: 'Covered', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  not_due: { label: 'Not due', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  paused: { label: 'Paused', bg: 'var(--tint-navy)', fg: 'var(--salis-navy)' },
}

function StandingBadge({ row }: { row: ReorderStatusRow }) {
  const { t } = usePreferences()
  const entry = STANDING[row.standing]
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge background={entry.bg} color={entry.fg}>
        {t(entry.label)}
      </Badge>
      {row.standing === 'covered' && row.coveredBy ? (
        <span dir="ltr" className="font-mono text-[12px] text-muted">
          {row.coveredBy}
        </span>
      ) : null}
    </span>
  )
}

/* ------------------------------------------------------------------ the form */

const ruleForm = z
  .object({
    partId: z.string(),
    reorderPoint: z.string(),
    reorderQty: z.string(),
    preferredSupplierId: z.string(),
    status: z.string(),
    notes: z.string(),
  })
  .transform((values) => {
    const whole = (raw: string) => (raw.trim() === '' ? Number.NaN : Number(raw))
    const notes = values.notes.trim()
    return {
      partId: values.partId,
      reorderPoint: whole(values.reorderPoint),
      reorderQty: whole(values.reorderQty),
      status: (values.status || 'active') as 'active',
      ...(values.preferredSupplierId ? { preferredSupplierId: values.preferredSupplierId } : {}),
      ...(notes ? { notes } : {}),
    }
  })
  .pipe(reorderRuleCreate as unknown as z.ZodType<z.output<typeof reorderRuleCreate>, any>)

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
] as const

/** Create or edit a rule. The part is fixed once a rule exists — a rule for a
 *  different part is a different rule — so editing shows it read-only. The
 *  reorder point is the person's figure; the part's own low-stock level is
 *  shown in the table beside it, never silently copied. */
export function RuleFormModal({
  open,
  onClose,
  existing,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  existing?: ReorderStatusRow
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('reorderRules')
  const update = useUpdate('reorderRules')
  const remove = useDelete('reorderRules')
  const parts = useCollection('parts', { pageSize: 200, sort: 'name' })
  const suppliers = useCollection('suppliers', { pageSize: 200 })
  const editing = Boolean(existing)

  const partOptions = (parts.data ?? [])
    .filter((p) => typeof p._id === 'string')
    .map((p) => ({ value: p._id as string, label: `${p.name} (${p.sku})` }))
  const supplierOptions = [
    { value: '', label: 'No preference' },
    ...(suppliers.data ?? [])
      .filter((s) => typeof s._id === 'string' && s.status === 'active')
      .map((s) => ({ value: s._id as string, label: s.name })),
  ]

  const form = useZodForm({
    schema: ruleForm,
    initial: {
      partId: existing?.partId ?? '',
      reorderPoint: existing ? String(existing.reorderPoint) : '',
      reorderQty: existing ? String(existing.reorderQty) : '',
      preferredSupplierId: existing?.preferredSupplierId ?? '',
      status: existing?.status ?? 'active',
      notes: existing?.notes ?? '',
    },
    async onSubmit(values) {
      try {
        if (existing) {
          const { partId: _fixed, ...patch } = values
          void _fixed
          await update.mutateAsync({
            id: existing._id,
            patch: asPatch<ReorderRuleRow>({
              ...patch,
              preferredSupplierId: values.preferredSupplierId ?? null,
            }),
            options: { version: existing._version },
          })
        } else {
          await create.mutateAsync({ input: asPatch<ReorderRuleRow>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: t(editing ? 'Reorder rule updated' : 'Reorder rule added') })
      onSaved()
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    if (!existing) return
    const agreed = await confirm({
      title: t('Remove reorder rule?'),
      description: existing.partName,
      icon: 'Trash2',
      confirmLabel: t('Remove'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id: existing._id })
    } catch (cause) {
      toast.show({
        title: t('Could not remove the rule'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Reorder rule removed'), description: existing.partName })
    onSaved()
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'RotateCcw'}
      title={t(editing ? 'Edit Reorder Rule' : 'Add Reorder Rule')}
      dismissible={!busy}
      footer={
        <>
          {editing ? (
            <Button variant="subtle" size="lg" onClick={() => void handleDelete()} disabled={busy} className={DESTRUCTIVE_BUTTON}>
              <Icon name="Trash2" size={14} />
              {t('Remove')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Rule')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        {editing ? (
          <p className="m-0 text-[13px] text-body">
            {existing?.partName} <span dir="ltr" className="font-mono text-muted">{existing?.partSku}</span>
          </p>
        ) : (
          <Field name="partId" label="Part" kind="searchselect" required options={partOptions} />
        )}
        <Field
          name="reorderPoint"
          label="Reorder point"
          required
          hint="Draft a requisition when available stock (on hand minus reserved) is at or below this."
        />
        <Field name="reorderQty" label="Reorder quantity" required hint="How many units the drafted requisition asks for." />
        <Field name="preferredSupplierId" label="Preferred supplier" kind="select" options={supplierOptions} />
        <Field name="status" label="Status" kind="select" options={STATUS_OPTIONS} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Rule')}
        </button>
      </Form>
    </Modal>
  )
}

/* ---------------------------------------------------------------- the screen */

export function AutomatedReordering() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const pause = useUpdate('reorderRules')
  const [editing, setEditing] = useState<ReorderStatusRow | 'new' | null>(null)

  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => procurementInsights!.reorderStatus(),
    enabled: procurementInsights !== null,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: STATUS_KEY })

  const evaluate = useMutation({
    mutationFn: () => procurementInsights!.evaluateReorder(),
    onSuccess(result) {
      const codes = result.created.map((c) => c.requisitionCode).join(', ')
      toast.show({
        title:
          result.created.length === 0
            ? t('No new requisitions drafted')
            : `${t('Draft requisitions created')}: ${result.created.length}`,
        description: [
          codes,
          result.covered.length ? `${t('Already covered')}: ${result.covered.length}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })
      refresh()
      void client.invalidateQueries({ queryKey: ['requisitions'] })
    },
    onError(cause) {
      toast.show({
        title: t('Could not run the reorder check'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
    },
  })

  const togglePause = async (row: ReorderStatusRow) => {
    try {
      await pause.mutateAsync({
        id: row._id,
        patch: { status: row.status === 'active' ? 'paused' : 'active' },
        options: { version: row._version },
      })
    } catch (cause) {
      toast.show({
        title: t('Could not change the rule'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
      return
    }
    refresh()
  }

  const header = isMobile ? (
    <MobilePageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />
  ) : (
    <PageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (procurementInsights === null) {
    return (
      <div className={shell}>
        {header}
        <LiveOnlyNotice endpoint="procurement/reorder/status" />
      </div>
    )
  }
  if (status.isError) {
    return <ErrorState description={status.error?.message} onRetry={() => void status.refetch()} />
  }

  const data = status.data
  const kpis = data
    ? [
        { label: t('Reorder rules'), value: String(data.counts.rules), icon: 'RotateCcw', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Due now'), value: String(data.counts.due), icon: 'AlertCircle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
        { label: t('Covered by an open document'), value: String(data.counts.covered), icon: 'FileText', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Paused'), value: String(data.counts.paused), icon: 'Pause', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
      ]
    : []

  const columns: Column<ReorderStatusRow>[] = [
    { header: t('Part'), cell: (r) => r.partName },
    { header: t('SKU'), cell: (r) => r.partSku, code: true },
    { header: t('Available'), cell: (r) => <span className="font-semibold">{r.available}</span> },
    { header: t('Reorder point'), cell: (r) => r.reorderPoint },
    { header: t('Low-stock level'), cell: (r) => <span className="text-muted">{r.partReorderLevel}</span> },
    { header: t('Order quantity'), cell: (r) => r.reorderQty },
    { header: t('Preferred supplier'), cell: (r) => r.preferredSupplierName ?? <span className="text-muted">—</span> },
    { header: t('Standing'), cell: (r) => <StandingBadge row={r} /> },
    {
      header: t('Last drafted'),
      cell: (r) =>
        r.lastRequisitionCode ? (
          <span className="flex flex-col text-[12.5px]">
            <span dir="ltr" className="font-mono">{r.lastRequisitionCode}</span>
            <DateCell value={r.lastTriggeredAt} />
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: t('Actions'),
      cell: (r) => (
        <span className="inline-flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(r)} aria-label={t('Edit reorder rule')}>
            <Icon name="Pencil" size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void togglePause(r)}
            disabled={pause.isPending}
            aria-label={r.status === 'active' ? t('Pause reorder rule') : t('Resume reorder rule')}
          >
            <Icon name={r.status === 'active' ? 'Pause' : 'Play'} size={14} />
          </Button>
        </span>
      ),
    },
  ]

  return (
    <div className={shell}>
      {header}

      <SourceNote>
        {t('Running the check drafts one requisition for each due part and nothing more: drafts are never submitted, approved or ordered automatically, and a part already on an open requisition or purchase order is skipped, so running it twice creates nothing twice.')}
      </SourceNote>

      {data ? (
        data.leadTime.configured ? (
          <p className="m-0 text-[13px] text-body">
            {t('Drafts are needed by the run date plus the configured lead time:')}{' '}
            <span dir="ltr" className="font-mono">{data.leadTime.days}</span> {t('days')}
          </p>
        ) : (
          <Card className="flex items-start gap-3 p-4">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-salis-orange" />
            <p className="m-0 text-[13px] text-body">
              {t('Lead time not configured, so drafts carry no needed-by date. The organization decides it in settings:')}{' '}
              <span dir="ltr" translate="no" className="font-mono">{data.leadTime.key}</span>{' '}
              <span dir="ltr" translate="no" className="font-mono text-muted">({data.leadTime.decision})</span>
            </p>
          </Card>
        )
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => evaluate.mutate()} disabled={evaluate.isPending || !data}>
          <Icon name="Play" size={14} />
          {evaluate.isPending ? t('Checking...') : t('Draft requisitions for due parts')}
        </Button>
        <Button variant="outline" onClick={() => setEditing('new')}>
          <Icon name="Plus" size={14} />
          {t('Add Rule')}
        </Button>
      </div>

      {status.isLoading || !data ? (
        <Loading label={t('Loading reorder rules...')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>
          <DataTable
            caption="Reorder rules"
            columns={columns}
            rows={data.rows}
            rowKey={(r) => r._id}
            empty={
              <EmptyState
                icon="RotateCcw"
                title={t('No auto-reorder rules configured')}
                description={t('Add a rule to set the point at which a part should be reordered and how many to ask for.')}
              />
            }
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.partName} trailing={<StandingBadge row={r} />} />
                <MobileCardRow label={t('Available')}>{r.available}</MobileCardRow>
                <MobileCardRow label={t('Reorder point')}>{r.reorderPoint}</MobileCardRow>
                <MobileCardRow label={t('Order quantity')}>{r.reorderQty}</MobileCardRow>
                <MobileCardRow label={t('Actions')}>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(r)} aria-label={t('Edit reorder rule')}>
                    <Icon name="Pencil" size={14} />
                  </Button>
                </MobileCardRow>
              </>
            )}
          />
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Showing the first 500 rules; the tiles count all of them.')}</p>
          ) : null}
        </>
      )}

      {editing ? (
        <RuleFormModal
          open
          onClose={() => setEditing(null)}
          existing={editing === 'new' ? undefined : editing}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
