import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A SAR amount, mono and pinned LTR.
 *
 *  Two inputs, deliberately not one:
 *
 *  - `halalas` — the wire format. Money is stored as integer halalas
 *    (`18.40 SAR` is `1840`), and an amount that arrives that way is formatted
 *    with integer arithmetic, so no float ever touches it. Rendered per the
 *    Workshop Flow master (§9): `1,546.75 SAR`.
 *  - `sar` — a value already in riyals, which is what the ~500 existing call
 *    sites pass. Rendered by `formatSar` in the same suffix form,
 *    `1,546.75 SAR`, so every money figure in the app reads one way and
 *    matches the shapes `packages/contract` and the server emit.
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

/** A price the server may have withheld from the reader's role.
 *
 *  A withheld price arrives as `null`. It is said to be hidden, in words: a
 *  zero would be a wrong price and a dash would read as no price at all.
 *  `halalas` wins over `amount`, the display string older rows carry. */
export function MaybeHiddenMoney({
  halalas,
  amount,
  className,
  bare,
}: {
  halalas?: number | null
  amount?: string | null
  className?: string
  bare?: boolean
}) {
  const { t } = usePreferences()
  const sar = halalas != null ? halalas / 100 : amount != null ? parseSar(amount) : null
  if (sar === null) return <span className={cn(className, 'text-xs font-normal text-muted')}>{t('Hidden for your role')}</span>
  return <Money sar={sar} bare={bare} className={className} />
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
  const settled = /^-0(\.0+)?$/.test(amount) ? amount.slice(1) : amount
  const labelled = bare ? settled : `${settled} SAR`
  return parens && sar < 0 ? `(${labelled})` : labelled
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

/** Parses a pre-formatted money string back to a number.
 *
 *  Accepts both currency positions — the design data's prefix (`"SAR 1,840"`)
 *  and the app's suffix (`"1,840 SAR"`) — and a bare `"1,840"`, because the
 *  mock tables and older wire strings still carry the prefix while everything
 *  the app formats itself carries the suffix. The real API returns numbers. Screens call this so they can format consistently now and drop it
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

/** A money string someone else already formatted, in the app's suffix form.
 *
 *  The design fixtures and older wire strings carry the prefix (`"SAR 1,840"`);
 *  this moves the currency after the amount (`"1,840 SAR"`) and changes
 *  nothing else — no re-rounding, no added decimals — so the figure the source
 *  wrote is the figure shown. A string already in suffix form, or one that is
 *  not a SAR amount at all, is returned as it came. */
export function moneyText(value: string): string {
  const match = /^\s*SAR\s+(.+?)\s*$/i.exec(value)
  return match ? `${match[1]} SAR` : value
}
