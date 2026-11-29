import { cn } from '@/lib/cn'
import { computeInvoiceTotals, type InvoiceTotals } from '@/screens/finance/money'
import { BiLabel } from './BiLabel'
import { Money } from './Money'

/** Subtotal, VAT 15% and total from line amounts in integer halalas.
 *
 *  Nothing here is typed in: the three figures are computed from `lines` by the
 *  same transcription of the contract's money rule the finance screens use
 *  (`computeInvoiceTotals`), so a screen cannot show a total that is not the
 *  sum of what is above it. The figures are provisional until the server
 *  returns its own; a screen that already has the server's numbers shows them
 *  with `Money` directly. */
export function summariseHalalas(lines: readonly number[], discountHalalas = 0): InvoiceTotals {
  return computeInvoiceTotals(
    lines.map((unitPriceHalalas) => ({ qty: 1, unitPriceHalalas })),
    discountHalalas
  )
}

export function MoneySummary({
  lines,
  discountHalalas = 0,
  serverTotals,
  className,
}: {
  /** One entry per line, each an integer number of halalas. */
  lines: readonly number[]
  discountHalalas?: number
  /** The server's own subtotal, VAT and total, shown as given when the record
   *  already carries them (`lines` is then ignored). */
  serverTotals?: { subtotalHalalas: number; vatHalalas: number; totalHalalas: number }
  className?: string
}) {
  const totals: InvoiceTotals = serverTotals
    ? { ...summariseHalalas([], 0), subtotalHalalas: serverTotals.subtotalHalalas, taxHalalas: serverTotals.vatHalalas, totalHalalas: serverTotals.totalHalalas }
    : summariseHalalas(lines, discountHalalas)
  return (
    <dl className={cn('m-0 flex flex-col gap-2 rounded-lg border border-border bg-card p-4', className)}>
      <Row label="Subtotal" halalas={totals.subtotalHalalas} />
      {totals.discountHalalas > 0 ? <Row label="Discount" halalas={-totals.discountHalalas} /> : null}
      <Row label="VAT 15%" halalas={totals.taxHalalas} />
      <div className="border-t border-border pt-2">
        <Row label="Total" halalas={totals.totalHalalas} strong />
      </div>
    </dl>
  )
}

function Row({ label, halalas, strong }: { label: string; halalas: number; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="m-0">
        <BiLabel label={label} size={strong ? 'md' : 'sm'} />
      </dt>
      <dd className="m-0">
        <Money halalas={halalas} className={cn(strong ? 'text-base font-bold text-heading' : 'text-sm text-body')} />
      </dd>
    </div>
  )
}
