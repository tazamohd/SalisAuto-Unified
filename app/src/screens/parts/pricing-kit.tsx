/** Pieces Dynamic Pricing and Intelligent Price Optimizer share (BLK-013
 *  wave 2, pack AJ): a part's invoiced price history, and the price change a
 *  person makes. Neither screen changes a price by itself — a suggestion is
 *  shown, and a person with `inventory:e` may apply it (or any other price)
 *  through the ordinary part update, `PATCH /inventory/:id`. */
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type PriceHistory, type PricingRow } from '@/data/repository'
import { RepositoryError, useUpdate } from '@/data/useCollection'
import { asPatch } from '@/screens/registry/writes'
import { DateCell, Halalas } from '@/screens/portals/purchase/insights'
import { halalasToSarInput, sarInputToHalalas } from '@/screens/compliance/shared'
import { SettingsPanel, pct } from '@/screens/ai/predictive-kit'
import type { PricingReport } from '@/data/repository'

type HistoryLine = PriceHistory['history'][number]

/** Every live invoice line that sold this part, newest first. */
export function PriceHistoryModal({ part, onClose }: { part: PricingRow | null; onClose: () => void }) {
  const { t } = usePreferences()
  const history = useQuery({
    queryKey: ['predictive', 'price-history', part?._id],
    queryFn: () => predictiveApi!.priceHistory(part!._id),
    enabled: predictiveApi !== null && part !== null,
  })
  const columns: Column<HistoryLine>[] = [
    { header: 'Date', cell: (l) => <DateCell value={l.at} /> },
    { header: 'Invoice', cell: (l) => l.invoiceCode ?? <span className="text-muted">—</span>, code: true },
    { header: 'Qty', cell: (l) => <span dir="ltr">{l.qty}</span> },
    { header: 'Unit price', cell: (l) => <Halalas value={l.unitPriceHalalas} /> },
  ]
  return (
    <Modal open={part !== null} onClose={onClose} title="Invoiced price history" icon="History" description={part ? `${part.name} · ${part.sku}` : undefined}>
      {history.isError ? (
        <ErrorState description={history.error?.message} onRetry={() => void history.refetch()} />
      ) : (
        <div className="flex flex-col gap-2">
          {history.data && !history.data.invoicesVisible ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Invoice numbers are not shown: they need access to invoices.')}</p>
          ) : null}
          <DataTable
            caption="Invoiced price history"
            columns={columns}
            rows={history.data?.history ?? []}
            loading={history.isLoading}
            rowKey={(l, i) => `${l.invoiceCode ?? ''}-${l.at ?? ''}-${i}`}
            empty={<EmptyState icon="History" title={t('This part has not been invoiced yet')} />}
          />
          {history.data && history.data.total > history.data.history.length ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Showing the latest 200 invoice lines.')}</p>
          ) : null}
        </div>
      )}
    </Modal>
  )
}

/** A person changing a part's sell price — the normal part update, with the
 *  row's version so a concurrent change is refused rather than overwritten. */
export function PriceChangeModal({ part, onClose }: { part: PricingRow | null; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const update = useUpdate('parts')
  const initial = part ? halalasToSarInput(part.suggestedPriceHalalas ?? part.priceHalalas) : ''
  const [value, setValue] = useState(initial)
  const [partId, setPartId] = useState<string | null>(part?._id ?? null)
  if ((part?._id ?? null) !== partId) {
    setPartId(part?._id ?? null)
    setValue(initial)
  }
  const halalas = sarInputToHalalas(value)
  /* Audit M5: selling below cost is worth a warning — the margin is negative
   * — but not a refusal: a clearance price is sometimes meant, so Save stays
   * enabled. Orange and worded, never colour alone. */
  const belowCost =
    part !== null && halalas !== null && part.costHalalas !== null && halalas < part.costHalalas
  const save = async () => {
    if (!part || halalas === null) return
    try {
      await update.mutateAsync({ id: part._id, patch: asPatch({ priceHalalas: halalas }), options: { version: part.version } })
      await client.invalidateQueries({ queryKey: ['predictive', 'pricing'] })
      toast.show({ title: t('Price updated'), description: `${part.name} · ${value} SAR` })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not update the price'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }
  return (
    <Modal
      open={part !== null}
      onClose={onClose}
      title="Change sell price"
      icon="Tag"
      description={part ? `${part.name} · ${part.sku}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void save()} disabled={halalas === null || update.isPending}>
            {update.isPending ? t('Saving...') : t('Save price')}
          </Button>
        </>
      }
    >
      {part ? (
        <div className="flex flex-col gap-3 text-[13px]">
          <p className="m-0">
            {t('Current price')}: <Halalas value={part.priceHalalas} />
            {part.suggestedPriceHalalas !== null ? (
              <>
                {' '}· {t('Suggested')}: <Halalas value={part.suggestedPriceHalalas} />
              </>
            ) : null}
          </p>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('New sell price (SAR)')}</span>
            <Input value={value} onChange={(event) => setValue(event.target.value)} inputMode="decimal" dir="ltr" aria-label={t('New sell price (SAR)')} className="w-40 font-mono" aria-describedby={belowCost ? 'price-below-cost-warning' : undefined} />
          </label>
          {belowCost && part.costHalalas !== null ? (
            <p id="price-below-cost-warning" role="status" className="m-0 flex items-start gap-1.5 text-[12.5px] font-semibold text-orange-ink">
              <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
              <span>
                {t('This price is below the part’s cost')} (<Halalas value={part.costHalalas} />)
                {' — '}
                {t('every sale at it loses money. You can still save it if that is intended.')}
              </span>
            </p>
          ) : null}
          <p className="m-0 text-[12.5px] text-muted">{t('This changes the part’s sell price for future estimates and invoices. Nothing already invoiced changes.')}</p>
        </div>
      ) : null}
    </Modal>
  )
}

/** The target margin band (D-212, D-213). */
export function MarginBandPanel({ report }: { report: PricingReport }) {
  return (
    <SettingsPanel
      title="Target margin band"
      refresh={['predictive', 'pricing']}
      specs={[
        { setting: report.settings.min, label: 'Lowest target margin (basis points, 2500 = 25%)', module: 'settings', kind: 'number', min: -10_000, max: 9_999 },
        { setting: report.settings.max, label: 'Highest target margin (basis points, 3500 = 35%)', module: 'settings', kind: 'number', min: -10_000, max: 9_999 },
      ]}
    />
  )
}

export function MarginCell({ row }: { row: PricingRow }) {
  if (row.marginBps === null) return <span className="text-muted">—</span>
  return <span dir="ltr" className="font-mono text-[12.5px]">{pct(row.marginBps)}</span>
}
