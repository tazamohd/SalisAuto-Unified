import type { ReactNode } from 'react'
import { useBiLabel } from '@/components/ui/BiLabel'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/FieldGrid'
import { MaybeHiddenMoney } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { EstimateLineRow } from './api'

/** The estimate's priced lines, in the board's two required groups: parts by
 *  the piece and labour by the hour. A line with an inspection finding behind
 *  it wears the Recommended mark in whichever group it belongs to.
 *
 *  The board tags both groups "Required". That is not drawn, because it is not
 *  true here: the approval page lets the customer leave out any line. */
export function EstimateLineTables({
  parts,
  labour,
  recommendedLineIds,
  pricesHidden,
  loading,
  emptyParts,
  emptyLabour,
}: {
  parts: EstimateLineRow[]
  labour: EstimateLineRow[]
  recommendedLineIds: ReadonlySet<string>
  /** The role may not see estimate prices, so the server sent none. */
  pricesHidden: boolean
  loading: boolean
  emptyParts: ReactNode
  emptyLabour: ReactNode
}) {
  const { t } = usePreferences()
  const partsTitle = useBiLabel('Parts').both
  const labourTitle = useBiLabel('Labor').both

  const price = (halalas: number | null, className?: string) => (
    <MaybeHiddenMoney halalas={pricesHidden ? null : halalas} className={className} />
  )
  const amount = (row: EstimateLineRow) =>
    price(row.unitPriceHalalas === null ? null : row.qty * row.unitPriceHalalas, 'font-semibold')
  const name = (row: EstimateLineRow) => <LineDescription line={row} recommended={recommendedLineIds.has(row.id)} />

  const partsColumns: Column<EstimateLineRow>[] = [
    { header: 'Description', cell: name },
    { header: 'Quantity', align: 'end', className: 'font-mono', cell: (row) => String(row.qty) },
    { header: 'Unit Price', align: 'end', cell: (row) => price(row.unitPriceHalalas) },
    { header: 'Total', align: 'end', cell: amount },
  ]
  const labourColumns: Column<EstimateLineRow>[] = [
    { header: 'Description', cell: name },
    { header: 'Hours', align: 'end', className: 'font-mono', cell: (row) => row.qty.toFixed(1) },
    { header: 'Hourly rate', align: 'end', cell: (row) => price(row.unitPriceHalalas) },
    { header: 'Total', align: 'end', cell: amount },
  ]
  const cardHeader = (row: EstimateLineRow) => (
    <MobileCardHeader
      leading={<span className="text-[13px] text-body">{name(row)}</span>}
      trailing={<span className="text-[13px] font-semibold text-heading">{amount(row)}</span>}
    />
  )

  return (
    <>
      <Panel icon="Package" title={partsTitle}>
        <DataTable
          caption="Parts line items"
          columns={partsColumns}
          rows={parts}
          rowKey={(row) => row.id}
          loading={loading}
          empty={emptyParts}
          mobileCard={(row) => (
            <>
              {cardHeader(row)}
              <MobileCardRow label={t('Quantity')} value={String(row.qty)} />
              <MobileCardRow label={t('Unit Price')}>{price(row.unitPriceHalalas)}</MobileCardRow>
            </>
          )}
        />
      </Panel>
      <Panel icon="Wrench" title={labourTitle}>
        <DataTable
          caption="Labour line items"
          columns={labourColumns}
          rows={labour}
          rowKey={(row) => row.id}
          loading={loading}
          empty={emptyLabour}
          mobileCard={(row) => (
            <>
              {cardHeader(row)}
              <MobileCardRow label={t('Hours')} value={row.qty.toFixed(1)} />
              <MobileCardRow label={t('Hourly rate')}>{price(row.unitPriceHalalas)}</MobileCardRow>
            </>
          )}
        />
      </Panel>
    </>
  )
}

/** A line's name, in the reader's language first with the other under it, and
 *  marked when the inspection is why it is here.
 *
 *  The canvas groups these separately and tags the group "Customer optional",
 *  which is accurate: a recommended line is one the customer opts into, and
 *  that choice is already made — with real persistence — on the customer
 *  approval link, which sends the accepted line ids with the signature
 *  (`approvalLinkSign.acceptedLineIds`, `EstimateApproval.tsx`). So this
 *  marks which lines that choice will be about rather than offering a second
 *  copy of the control here, where unticking a line would change nothing. */
function LineDescription({ line, recommended }: { line: EstimateLineRow; recommended: boolean }) {
  const { language } = usePreferences()
  // `BiLabel` is not used for the chip itself: its sub-label is `text-muted`,
  // a slate picked for a white card, and on the orange chip it reads as a
  // different, dimmer word rather than the same word in the other language.
  // These two spans carry the chip's own ink.
  const chip = useBiLabel('Recommended')
  const both = Boolean(line.descriptionAr && line.descriptionAr !== line.description)
  const arabicFirst = both && language === 'ar'
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="min-w-0">
        <span {...(both ? { lang: arabicFirst ? 'ar' : 'en', dir: 'auto' as const } : {})}>
          {arabicFirst ? line.descriptionAr : line.description}
        </span>
        {both ? (
          <span lang={arabicFirst ? 'en' : 'ar'} dir="auto" className="block text-xs text-muted">
            {arabicFirst ? line.description : line.descriptionAr}
          </span>
        ) : null}
      </span>
      {recommended ? (
        <span className="inline-flex items-baseline gap-1 rounded-full bg-chip-orange px-2 py-0.5 font-action text-chip-orange-ink">
          <span className="text-[10px] font-semibold">{chip.primary}</span>
          <span aria-hidden="true" lang={chip.otherLang} className="text-[10px] opacity-80">
            · {chip.secondary}
          </span>
        </span>
      ) : null}
    </span>
  )
}
