// Design: project/workshop-flow/PurchaseOrder.dc.html (and .Mobile)
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type DraftLine, type Part } from './shared'

/** The pieces of the Purchase order board that the screen arranges twice —
 *  once for the desktop's two columns, once for the phone's one scroller.
 *  Every figure is the order being built (the lines in hand) or the parts
 *  collection; the totals are a preview the server recomputes on save. */

/** A board section: white card, 12px radius, its bilingual heading on top. */
export function BoardSection({
  title,
  action,
  className,
  children,
}: {
  /** English source string, translated here. */
  title?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <section className={cn('flex flex-col rounded-xl border border-border bg-card', className)}>
      {title ? (
        <div className="flex flex-wrap items-baseline justify-between gap-4 px-6 pb-3 pt-5">
          <h2 className="m-0 font-display text-xl font-bold leading-7 text-heading">{t(title)}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/** The board's − / qty / + control. The quantity never drops below one: a
 *  line that is not wanted is removed, not ordered at zero. */
function QtyStepper({
  line,
  onQty,
  size = 40,
}: {
  line: DraftLine
  onQty: (qty: number) => void
  size?: 40 | 44
}) {
  const { t } = usePreferences()
  const box = size === 44 ? 'h-11 w-11' : 'h-10 w-10'
  const step = cn(
    box,
    'flex flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-lg text-heading',
    'transition-[filter] duration-200 hover:brightness-[.96] disabled:cursor-not-allowed disabled:opacity-50',
    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
  )
  return (
    <span className="flex items-center justify-center gap-1">
      <button
        type="button"
        className={step}
        disabled={line.qty <= 1}
        aria-label={`${t('Decrease quantity')} · ${line.description}`}
        onClick={() => onQty(Math.max(1, line.qty - 1))}
      >
        <Icon name="Minus" size={16} />
      </button>
      <span dir="ltr" aria-live="polite" className="min-w-9 text-center font-mono text-[15px] font-semibold text-heading">
        {line.qty}
      </span>
      <button
        type="button"
        className={step}
        aria-label={`${t('Increase quantity')} · ${line.description}`}
        onClick={() => onQty(line.qty + 1)}
      >
        <Icon name="Plus" size={16} />
      </button>
    </span>
  )
}

function LineActions({ line, onEdit, onRemove }: { line: DraftLine; onEdit: () => void; onRemove: () => void }) {
  const { t } = usePreferences()
  return (
    <span className="flex justify-end gap-1.5">
      <Button variant="outline" size="sm" onClick={onEdit} aria-label={`${t('Edit')} · ${line.description}`}>
        <Icon name="Pencil" size={13} />
        {t('Edit')}
      </Button>
      <Button variant="outline" size="sm" onClick={onRemove} aria-label={`${t('Remove')} · ${line.description}`}>
        <Icon name="X" size={13} />
        {t('Remove')}
      </Button>
    </span>
  )
}

const TH = 'px-3 py-2.5 text-start align-bottom font-semibold'

/** The board's order-lines table: part (name over SKU), on hand, the qty
 *  stepper, unit cost and amount, with Edit and Remove kept from the screen
 *  before the port. */
export function LinesTable({
  lines,
  empty,
  onQty,
  onEdit,
  onRemove,
}: {
  lines: readonly DraftLine[]
  /** What an order with no lines shows — the screen's own empty state. */
  empty: ReactNode
  onQty: (index: number, qty: number) => void
  onEdit: (index: number) => void
  onRemove: (index: number) => void
}) {
  const { t } = usePreferences()
  if (!lines.length) return <>{empty}</>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <caption className="sr-only">{t('Purchase order line items')}</caption>
        <thead>
          <tr className="bg-page">
            <th scope="col" className={cn(TH, 'ps-6')}>
              {t('Part')}
            </th>
            <th scope="col" className={TH}>
              {t('On hand')}
            </th>
            <th scope="col" className={cn(TH, 'text-center')}>
              {t('Qty')}
            </th>
            <th scope="col" className={cn(TH, 'text-end')}>
              {t('Unit Cost')}
            </th>
            <th scope="col" className={cn(TH, 'text-end')}>
              {t('Amount')}
            </th>
            <th scope="col" className={cn(TH, 'pe-6 text-end')}>
              <span className="sr-only">{t('Actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index} className="border-t border-border hover:bg-row-hover">
              <td className="py-3 pe-3 ps-6">
                <span className="block font-semibold text-heading">{line.description}</span>
                {line.sku ? (
                  <span dir="ltr" className="block font-mono text-xs text-muted">
                    {line.sku}
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-3">
                {line.stock === null ? (
                  <span className="text-muted">—</span>
                ) : (
                  <span
                    dir="ltr"
                    className={cn(
                      'font-mono',
                      line.reorder !== null && line.stock <= line.reorder ? 'font-semibold text-orange-ink' : 'text-muted',
                    )}
                  >
                    {line.stock}
                  </span>
                )}
              </td>
              <td className="px-3 py-2">
                <QtyStepper line={line} onQty={(qty) => onQty(index, qty)} />
              </td>
              <td className="px-3 py-3 text-end text-muted">
                <Money sar={line.unitPriceHalalas / 100} />
              </td>
              <td className="px-3 py-3 text-end font-semibold text-heading">
                <Money sar={(line.qty * line.unitPriceHalalas) / 100} />
              </td>
              <td className="py-3 pe-6 ps-3">
                <LineActions line={line} onEdit={() => onEdit(index)} onRemove={() => onRemove(index)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The phone board's line rows: name over «unit × · amount», the stepper
 *  beside it; Edit and Remove under each row. */
export function LineRows({
  lines,
  empty,
  onQty,
  onEdit,
  onRemove,
}: {
  lines: readonly DraftLine[]
  /** What an order with no lines shows — the screen's own empty state. */
  empty: ReactNode
  onQty: (index: number, qty: number) => void
  onEdit: (index: number) => void
  onRemove: (index: number) => void
}) {
  const { t } = usePreferences()
  if (!lines.length) return <>{empty}</>
  return (
    <ul className="m-0 flex list-none flex-col p-0" aria-label={t('Order lines')}>
      {lines.map((line, index) => (
        <li key={index} className="flex flex-col gap-2 border-b border-border py-3">
          <div className="flex items-center gap-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-heading">{line.description}</span>
              <span dir="ltr" className="text-start font-mono text-xs text-muted">
                {formatSar(line.unitPriceHalalas / 100, { bare: true })} × · {formatSar((line.qty * line.unitPriceHalalas) / 100, { bare: true })}
              </span>
            </span>
            <QtyStepper line={line} onQty={(qty) => onQty(index, qty)} size={44} />
          </div>
          <LineActions line={line} onEdit={() => onEdit(index)} onRemove={() => onRemove(index)} />
        </li>
      ))}
    </ul>
  )
}

/** Subtotal, VAT and total — the board's «Summary». A preview: the server
 *  sums the order from its lines when it is saved. */
export function SummaryRows({
  totals,
  compact = false,
}: {
  totals: { subtotalHalalas: number; vatHalalas: number; totalHalalas: number }
  compact?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-2.5">
      {compact ? null : (
        <div className="flex justify-between text-sm text-body">
          <span>{t('Subtotal')}</span>
          <Money sar={totals.subtotalHalalas / 100} />
        </div>
      )}
      <div className={cn('flex justify-between text-muted', compact ? 'text-[13px]' : 'text-sm')}>
        <span>{t('VAT (15%)')}</span>
        <Money sar={totals.vatHalalas / 100} />
      </div>
      <div
        className={cn(
          'flex items-baseline justify-between',
          compact ? 'text-[15px] font-semibold' : 'border-t border-border pt-3',
        )}
      >
        <span className={compact ? undefined : 'text-base font-semibold text-heading'}>{t('Total')}</span>
        <Money
          sar={totals.totalHalalas / 100}
          className={compact ? 'text-heading' : 'text-[22px] font-semibold text-heading'}
        />
      </div>
    </div>
  )
}

/** The board's orange «needs approval» note, for the threshold this app
 *  actually has: the raiser's own approval ceiling. */
export function CeilingNote({ ceiling }: { ceiling: number | null }) {
  const { t } = usePreferences()
  return (
    <p
      role="note"
      className="m-0 flex items-start gap-2.5 rounded-xl border border-orange-tint-border bg-orange-tint px-5 py-4 text-orange-ink"
    >
      <Icon name="AlertTriangle" size={18} className="mt-0.5 flex-shrink-0" />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">
          {t('This total is above your approval ceiling')}{' '}
          (
          <span dir="ltr" className="font-mono">
            {ceiling === null ? '∞' : formatSar(ceiling)}
          </span>
          )
        </span>
        <span className="text-xs">
          {t('The order can still be raised; approval escalates to a role with a higher ceiling, and the server re-checks the same limit.')}
        </span>
      </span>
    </p>
  )
}

/** Parts at or under their reorder point, each one tap from a line — the
 *  board's blue suggestion strip, built from the stock it is about rather
 *  than from a recommendation nobody computes. */
export function BelowReorder({ parts, onOrder }: { parts: readonly Part[]; onOrder: (part: Part) => void }) {
  const { t } = usePreferences()
  return (
    <section
      aria-labelledby="po-below-reorder"
      className="flex flex-col gap-3 rounded-xl border border-blue-tint-border bg-blue-tint px-5 py-4 text-blue-ink"
    >
      <h2 id="po-below-reorder" className="m-0 flex items-center gap-2 text-[13px] font-semibold">
        <Icon name="AlertTriangle" size={16} />
        {t('Stock Alert')}
      </h2>
      {parts.length ? (
        <ul className="m-0 flex list-none flex-col p-0 text-body">
          {parts.map((part) => (
            <li key={part.sku} className="flex items-center gap-2.5 border-b border-blue-tint-border py-2 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-heading">{part.name}</span>
                <span dir="ltr" className="block text-start font-mono text-[11px] text-muted">
                  {part.sku}
                </span>
              </span>
              <span className="whitespace-nowrap text-end">
                <span dir="ltr" className="font-mono text-[13px] font-bold text-orange-ink">
                  {part.stock}
                </span>
                <span className="text-[11px] text-muted"> / {part.reorder}</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => onOrder(part)} aria-label={`${t('Order')} · ${part.name}`}>
                <Icon name="Plus" size={13} />
                {t('Order')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-body">
          {t('Nothing below reorder level')} · {t('Every part is at or above its reorder point.')}
        </p>
      )}
    </section>
  )
}
