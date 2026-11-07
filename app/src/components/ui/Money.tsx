import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A SAR amount, mono and pinned LTR.
 *
 *  Two inputs, deliberately not one:
 *
 *  - `halalas` — the wire format. Money is stored as integer halalas
 *    (`SAR 18.40` is `1840`), and an amount that arrives that way is formatted
 *    with integer arithmetic, so no float ever touches it. Rendered per the
 *    Workshop Flow master (§9): `1,546.75 SAR`.
 *  - `sar` — a value already in riyals, which is what the ~500 existing call
 *    sites pass. Rendered by `formatSar`, the handoff convention
 *    `SAR 1,546.75` that `tests/unit/money.test.ts` and some 280 screen
 *    assertions pin. Moving those to the master's suffix form is one edit to
 *    `formatSar` plus those assertions; it is a product decision, not a side
 *    effect of a component restyle, so it is not made here.
 *
 *  Always LTR: an Arabic page would otherwise let the bidi algorithm move the
 *  currency to the wrong end of the number. */
export function Money({
  sar,
  halalas,
  className,
  /** Drop the currency, for columns that carry it in the header. */
  bare,
}: {
  className?: string
  bare?: boolean
} & ({ sar: number; halalas?: undefined } | { halalas: number | bigint; sar?: undefined })) {
  const text = halalas !== undefined ? formatHalalas(halalas, { bare }) : formatSar(sar as number, { bare })
  return (
    <span dir="ltr" className={cn('font-mono', className)}>
      {text}
    </span>
  )
}

/** Integer halalas → `1,546.75 SAR`, exactly.
 *
 *  Works on `bigint` so an amount past `Number.MAX_SAFE_INTEGER` (a fleet
 *  ledger total, summed server-side) keeps every digit. A `number` that is not
 *  an integer is not a halala amount at all — something upstream divided or
 *  multiplied — and renders as `—` rather than a confidently wrong figure. */
export function formatHalalas(halalas: number | bigint, { bare }: { bare?: boolean } = {}): string {
  if (typeof halalas === 'number' && !Number.isSafeInteger(halalas)) return '—'
  const value = BigInt(halalas)
  const negative = value < 0n
  const abs = negative ? -value : value
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const fraction = (abs % 100n).toString().padStart(2, '0')
  const amount = `${negative ? '-' : ''}${whole}.${fraction}`
  return bare ? amount : `${amount} SAR`
}

/** The VAT line every invoice, estimate and delivery summary carries on its
 *  own row (master §9: "VAT 15% always shown as its own line").
 *
 *  Takes the VAT the server computed, in halalas. It does not derive 15% of a
 *  net figure itself: VAT rounding is the ledger's rule, and a second
 *  implementation on the client is how a printed invoice and a posted one
 *  disagree by a halala. */
export function VatLine({ vatHalalas, className }: { vatHalalas: number | bigint; className?: string }) {
  const { t } = usePreferences()
  return (
    <div className={cn('flex items-baseline justify-between gap-3 text-sm text-body', className)}>
      <span>{t('VAT 15%')}</span>
      <Money halalas={vatHalalas} className="font-semibold text-heading" />
    </div>
  )
}

export function formatSar(
  sar: number,
  { bare, decimals = 2, parens }: { bare?: boolean; decimals?: number; parens?: boolean } = {},
): string {
  if (!Number.isFinite(sar)) return '—'

  const abs = parens ? Math.abs(sar) : sar
  const amount = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  const settled = amount === '-0.00' ? '0.00' : amount
  const prefixed = bare ? settled : `SAR ${settled}`
  return parens && sar < 0 ? `(${prefixed})` : prefixed
}

/** Label + SAR amount on one row, used in invoice/estimate/delivery summaries.
 *  Pass `sar` for values already in riyals or `halalas` for wire-format values. */
export function SummaryRow({
  label,
  sar,
  halalas,
  muted,
}: {
  label: string
  sar?: number
  halalas?: number
  muted?: boolean
}) {
  const amount = halalas != null ? halalas / 100 : (sar ?? 0)
  return (
    <div className="flex justify-between text-[13px] text-body">
      <span>{label}</span>
      <Money sar={amount} className={muted ? 'text-muted' : 'font-semibold'} />
    </div>
  )
}

/** Parses the design's pre-formatted strings ("SAR 1,840") back to a number.
 *
 *  The mock tables store money as display strings; the real API will return
 *  numbers. Screens call this so they can format consistently now and drop it
 *  the day the field becomes numeric. */
export function parseSar(value: string): number {
  /* A ledger writes a negative in brackets: "(1,200)" is −1,200. The brackets
   * are exactly what the punctuation strip removes, so they are read first —
   * otherwise the sign goes with them and any total meeting one swings by
   * twice the amount. */
  const bracketed = /^\(.*\)$/.test(value.replace(/SAR/gi, '').trim())
  const digits = value.replace(/[^\d.-]/g, '')
  const parsed = Number.parseFloat(digits)
  if (!Number.isFinite(parsed)) return 0
  return bracketed ? -Math.abs(parsed) : parsed
}
