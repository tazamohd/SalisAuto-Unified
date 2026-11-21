import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import type { BranchStockBranch, BranchStockResponse, BranchStockRow } from '@contract'
import { SearchField, Section } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import {
  Field,
  Form,
  FormActions,
  FormErrorSummary,
  ServerValidationError,
  SubmitButton,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Figure, Qty } from './bits'
import { asFormError, idempotencyKey, quantitySchema } from './movement-modal'
import { type BranchStockApi, type MovementApi } from './transport'

/* ═══════════════════════════════════════════ stock on every branch's shelf */

const PAGE_SIZE = 50

/** The value the source picker uses for stock on no branch's shelf. Not a
 *  branch id (those are 26-character ULIDs), so it cannot collide with one. */
const UNALLOCATED = 'unallocated'

/** A shelf at or below the part's reorder point while it still holds some —
 *  the same test the server's `low` filter applies. An empty shelf is not
 *  "low": most branches never stock most parts. */
export function shelfIsLow(row: BranchStockRow, qty: number | undefined): boolean {
  return qty !== undefined && qty > 0 && qty <= row.reorderLevel
}

/** Where a transfer of this part can come from, for this viewer.
 *
 *  A branch-scoped account sends only from its own shelf, only when the shelf
 *  holds some, and only a part already in the organization catalog: moving a
 *  branch's own part to another branch adds it to the catalog, which the server
 *  leaves to an organization-wide account. That account may send from any
 *  shelf that holds some, or allocate stock no shelf holds yet. */
export function transferSources(
  row: BranchStockRow,
  branches: readonly BranchStockBranch[],
  viewerBranchId: string | null,
): { value: string; branchId: string | null; available: number }[] {
  if (viewerBranchId) {
    if (row.homeBranchId !== null) return []
    const held = row.byBranch[viewerBranchId] ?? 0
    return held > 0 ? [{ value: viewerBranchId, branchId: viewerBranchId, available: held }] : []
  }
  const out: { value: string; branchId: string | null; available: number }[] = branches
    .filter((branch) => (row.byBranch[branch.id] ?? 0) > 0)
    .map((branch) => ({ value: branch.id, branchId: branch.id, available: row.byBranch[branch.id] ?? 0 }))
  if (row.unallocated > 0) out.push({ value: UNALLOCATED, branchId: null, available: row.unallocated })
  return out
}

/** The cross-branch stock view (2030-XBS).
 *
 *  Parts down the side, branches across, the quantity on each branch's shelf
 *  in the cells. Every branch sees every branch — "Jeddah has three" is what
 *  lets Riyadh ask for them — and the endpoint returns quantities only, so no
 *  price or cost can reach this table. A shelf at or below the part's reorder
 *  point is marked orange with an icon; positive state stays blue. */
export function BranchStockTab({
  api,
  movements,
  unavailable,
  mayEdit,
}: {
  api: BranchStockApi | null
  movements: MovementApi | null
  unavailable: string | null
  mayEdit: boolean
}) {
  const { t, rtl } = usePreferences()
  const [query, setQuery] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [transferring, setTransferring] = useState<BranchStockRow | null>(null)

  const filter = { q: query, low: lowOnly, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }
  const result = useQuery({
    queryKey: ['inventory-branch-stock', filter],
    queryFn: () => (api as BranchStockApi).list(filter),
    enabled: api !== null,
  })
  const data: BranchStockResponse | undefined = result.data

  const branchName = useCallback(
    (branch: BranchStockBranch) => (rtl && branch.nameAr ? branch.nameAr : branch.name),
    [rtl],
  )

  const columns = useMemo<Column<BranchStockRow>[]>(() => {
    if (!data) return []
    const seen = new Set<string>()
    const branchColumns = data.branches.map((branch): Column<BranchStockRow> => {
      // Two branches may share a name; the header is also the column key.
      let header = branchName(branch)
      if (seen.has(header)) header = `${header} · ${branch.id.slice(-4)}`
      seen.add(header)
      return {
        header,
        cell: (row) => (
          <ShelfCell row={row} qty={row.byBranch[branch.id]} here={branch.id === data.viewerBranchId} />
        ),
        code: true,
      }
    })
    return [
      { header: 'Part Name', cell: (row) => row.name },
      { header: 'SKU', cell: (row) => row.sku, code: true },
      ...branchColumns,
      { header: 'Unallocated', cell: (row) => <Qty value={row.unallocated} muted />, code: true },
      { header: 'Total', cell: (row) => <Qty value={row.totalOnHand} />, code: true },
      { header: 'Reorder At', cell: (row) => <Qty value={row.reorderLevel} muted />, code: true },
      ...(mayEdit && movements
        ? [
            {
              header: 'Actions',
              cell: (row: BranchStockRow) =>
                transferSources(row, data.branches, data.viewerBranchId).length > 0 ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    aria-label={`${t('Transfer')} — ${row.name}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      setTransferring(row)
                    }}
                  >
                    <Icon name="ArrowLeftRight" size={14} />
                    {t('Transfer')}
                  </Button>
                ) : null,
            },
          ]
        : []),
    ]
  }, [data, branchName, mayEdit, movements, t])

  if (!api) {
    return (
      <Section title="Stock by Branch">
        <EmptyState title={t('Stock by branch needs the live server')} description={t(unavailable ?? '')} />
      </Section>
    )
  }

  return (
    <Section
      title="Stock by Branch"
      subtitle="What every branch holds of each part. Quantities only — prices and costs are not shown here."
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-body">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(event) => {
                setLowOnly(event.target.checked)
                setPage(1)
              }}
              aria-label={t('Only parts low somewhere')}
              className="h-4 w-4 accent-salis-blue"
            />
            {t('Only parts low somewhere')}
          </label>
          <SearchField
            value={query}
            onChange={(next) => {
              setQuery(next)
              setPage(1)
            }}
            placeholder={t('Search parts...')}
            className="w-full sm:w-[280px]"
          />
        </div>
      }
    >
      {result.isError ? (
        <ErrorState
          title={t("Couldn't load stock by branch")}
          description={t('The request failed. Nothing has been changed — retry, or check the service status if this keeps happening.')}
          onRetry={() => void result.refetch()}
        />
      ) : (
        <DataTable
          caption="Stock on each branch's shelf by part"
          className="border-0 shadow-none"
          columns={columns}
          rows={data?.rows ?? []}
          rowKey={(row) => row.partId}
          loading={result.isLoading}
          empty={
            <EmptyState
              title={t('No parts match')}
              description={
                lowOnly
                  ? t('No part is at or below its reorder point on any branch.')
                  : t('No part in this organization matches the search.')
              }
            />
          }
          pagination={
            data && data.total > PAGE_SIZE
              ? { page, pageSize: PAGE_SIZE, total: data.total, onPageChange: setPage }
              : undefined
          }
          mobileCard={(row) => (
            <>
              <MobileCardHeader title={row.name} />
              <MobileCardRow label={t('SKU')}>
                <span className="font-mono" dir="ltr">
                  {row.sku}
                </span>
              </MobileCardRow>
              {(data?.branches ?? []).map((branch) => (
                <MobileCardRow key={branch.id} label={branchName(branch)}>
                  <ShelfCell row={row} qty={row.byBranch[branch.id]} here={branch.id === data?.viewerBranchId} />
                </MobileCardRow>
              ))}
              <MobileCardRow label={t('Unallocated')}>
                <Qty value={row.unallocated} muted />
              </MobileCardRow>
              <MobileCardRow label={t('Total')}>
                <Qty value={row.totalOnHand} />
              </MobileCardRow>
              {mayEdit && movements && data && transferSources(row, data.branches, data.viewerBranchId).length > 0 ? (
                <Button
                  size="sm"
                  variant="subtle"
                  aria-label={`${t('Transfer')} — ${row.name}`}
                  onClick={() => setTransferring(row)}
                >
                  <Icon name="ArrowLeftRight" size={14} />
                  {t('Transfer')}
                </Button>
              ) : null}
            </>
          )}
        />
      )}

      {transferring && data && movements ? (
        <BranchTransferModal
          row={transferring}
          branches={data.branches}
          viewerBranchId={data.viewerBranchId}
          branchName={branchName}
          api={movements}
          onClose={() => setTransferring(null)}
        />
      ) : null}
    </Section>
  )
}

/** One shelf's quantity. Absent means the branch has never held the part,
 *  which reads as a dash rather than a zero somebody counted. */
function ShelfCell({ row, qty, here }: { row: BranchStockRow; qty: number | undefined; here: boolean }) {
  const { t } = usePreferences()
  if (qty === undefined) {
    return (
      <span className="text-[13px] text-muted" title={t('This branch has never held this part')}>
        —
      </span>
    )
  }
  const low = shelfIsLow(row, qty)
  return (
    <span
      className={
        low
          ? 'inline-flex items-center gap-1 font-mono text-[13px] font-semibold text-salis-orange-ink'
          : here
            ? 'font-mono text-[13px] font-semibold text-salis-blue'
            : 'font-mono text-[13px]'
      }
      dir="ltr"
      title={low ? t('At or below the reorder point') : undefined}
    >
      {low ? <Icon name="AlertTriangle" size={12} aria-hidden /> : null}
      {qty}
    </span>
  )
}

/* ═════════════════════════════════════════ moving stock between two shelves */

const transferSchema = z
  .object({
    from: z.string().min(1, 'Choose where the stock comes from.'),
    to: z.string().min(1, 'Choose the destination branch.'),
    qty: quantitySchema,
    ref: z.string().trim().max(64, 'A reference can be at most 64 characters.'),
    reason: z.string().trim().min(1, 'Say why this movement was made.').max(500),
  })
  .refine((values) => values.from !== values.to, {
    path: ['to'],
    message: 'Stock is already at that branch.',
  })

export function BranchTransferModal({
  row,
  branches,
  viewerBranchId,
  branchName,
  api,
  onClose,
}: {
  row: BranchStockRow
  branches: readonly BranchStockBranch[]
  viewerBranchId: string | null
  branchName: (branch: BranchStockBranch) => string
  api: MovementApi
  onClose: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const sources = transferSources(row, branches, viewerBranchId)
  const labelOf = (branchId: string | null) => {
    if (branchId === null) return t('Unallocated')
    const branch = branches.find((candidate) => candidate.id === branchId)
    return branch ? branchName(branch) : branchId
  }

  const form = useZodForm({
    schema: transferSchema,
    initial: { from: sources[0]?.value ?? '', to: '', qty: '', ref: '', reason: '' },
    async onSubmit(values) {
      const source = sources.find((candidate) => candidate.value === values.from)
      if (!source) throw new ServerValidationError({ from: t('Choose where the stock comes from.') })
      const qty = Number(values.qty)
      // The server's own bound, checked early: a shelf gives what it holds.
      if (qty > source.available) {
        throw new ServerValidationError({ qty: `${t('Only this many can be taken from here:')} ${source.available}` })
      }
      try {
        await api.record(
          row.partId,
          {
            type: 'transfer',
            qty,
            toBranchId: values.to,
            ...(viewerBranchId ? {} : { fromBranchId: source.branchId }),
            ...(values.ref ? { ref: values.ref } : {}),
            reason: values.reason,
          },
          idempotencyKey(),
        )
      } catch (error) {
        throw asFormError(error)
      }
      await client.invalidateQueries({ queryKey: ['inventory-branch-stock'] })
      await client.invalidateQueries({ queryKey: ['inventory-movements'] })
      await client.invalidateQueries({ queryKey: ['parts'] })
      toast.show({
        title: t('Stock transferred'),
        description: `${row.name}: ${labelOf(source.branchId)} → ${labelOf(values.to)}`,
      })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const chosen = sources.find((candidate) => candidate.value === form.values.from)
  const destinations = branches
    .filter((branch) => branch.id !== chosen?.branchId)
    .map((branch) => ({ value: branch.id, label: branchName(branch) }))

  return (
    <Modal
      open
      onClose={close}
      variant="lifecycle"
      icon="ArrowLeftRight"
      title="Transfer Stock"
      description={t('Takes the stock off one branch’s shelf and puts it on another’s in one step. The organization total does not change.')}
      meta={
        <span dir="ltr" className="font-mono">
          {row.sku}
        </span>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5">
          <Figure label="Total" value={row.totalOnHand} />
          <Figure label="Reserved" value={row.reserved} />
          {chosen ? <Figure label="Available Here" value={chosen.available} tone="blue" /> : null}
        </div>
        <Field
          name="from"
          label="From"
          kind="select"
          required
          options={sources.map((source) => ({
            value: source.value,
            label: `${labelOf(source.branchId)} (${source.available})`,
          }))}
          hint={viewerBranchId ? 'Your account sends from its own branch.' : 'A shelf that holds this part, or stock not yet on any shelf.'}
        />
        <Field name="to" label="To" kind="select" required options={destinations} />
        <Field name="qty" label="Quantity Transferred" required placeholder="0" hint="Whole units only." />
        <Field name="ref" label="Transfer Note" hint="The transfer document, so both branches can reconcile against it." />
        <Field
          name="reason"
          label="Reason"
          kind="textarea"
          rows={2}
          required
          hint="Recorded on the movement and in the audit log."
        />
        {row.homeBranchId ? (
          <p role="note" className="flex items-start gap-2.5 rounded border border-border bg-inset px-3.5 py-2.5 text-[13px] text-body">
            <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t('This part belongs to one branch today. Moving it to another branch adds it to the organization catalog, so the receiving branch can issue it.')}
          </p>
        ) : null}
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Transfer" />
        </FormActions>
      </Form>
    </Modal>
  )
}
