import { useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas, toHalalas } from '@/screens/finance/money'
import { BiLabel } from './BiLabel'
import { Money } from './Money'
import { StatusChip, type StatusVariant } from './StatusChip'

export type LineType = 'part' | 'labour' | 'paint'
export type PayerDecision = 'pending' | 'approved' | 'adjusted' | 'rejected'

export interface DecisionLine {
  id: string
  type: LineType
  description: string
  /** Arabic name of the line; shown first, with `description` beneath. */
  descriptionAr?: string | null
  qty: number
  unitHalalas: number
  totalHalalas: number
  decision: PayerDecision
  /** Only meaningful when `decision` is `adjusted`. */
  approvedHalalas: number | null
  reason: string | null
  photoCount: number
}

export interface LineDecisionPatch {
  decision?: PayerDecision
  approvedHalalas?: number | null
  reason?: string | null
}

export interface DecisionTotals {
  requestedHalalas: number
  approvedHalalas: number
  pendingCount: number
}

/** What one line is worth once its payer decision is in, in halalas.
 *  Pending and rejected lines are worth nothing yet; an adjusted line is worth
 *  its adjusted amount, never more than was requested. */
export function lineApprovedHalalas(line: DecisionLine): number {
  switch (line.decision) {
    case 'approved':
      return line.totalHalalas
    case 'adjusted':
      return Math.min(Math.max(line.approvedHalalas ?? 0, 0), line.totalHalalas)
    default:
      return 0
  }
}

/** The two totals the table foots, computed from the lines every time. */
export function computeDecisionTotals(lines: readonly DecisionLine[]): DecisionTotals {
  return {
    requestedHalalas: lines.reduce((sum, l) => sum + l.totalHalalas, 0),
    approvedHalalas: lines.reduce((sum, l) => sum + lineApprovedHalalas(l), 0),
    pendingCount: lines.filter((l) => l.decision === 'pending').length,
  }
}

const DECISIONS: readonly PayerDecision[] = ['pending', 'approved', 'adjusted', 'rejected']
const DECISION_LABEL: Record<PayerDecision, string> = {
  pending: 'Pending',
  approved: 'Approved',
  adjusted: 'Adjusted',
  rejected: 'Rejected',
}
const DECISION_VARIANT: Record<PayerDecision, StatusVariant> = {
  pending: 'neutral',
  approved: 'final',
  adjusted: 'positive',
  rejected: 'attention',
}
const TYPE_LABEL: Record<LineType, string> = { part: 'Part', labour: 'Labour', paint: 'Paint' }

const FIELD =
  'h-11 w-full rounded border border-border-strong bg-card px-3 text-sm text-body ' +
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

/** Estimate lines with the payer's decision on each.
 *
 *  An adjusted line carries its own approved amount, and an adjusted or
 *  rejected line carries the reason — both are asked for here and flagged when
 *  missing. The footer's "requested" and "approved" are computed from the
 *  lines (`computeDecisionTotals`), never typed. Controlled: the screen owns
 *  `lines` and applies each patch. `readOnly` shows the decisions as chips. */
export function LineDecisionTable({
  lines,
  onLineChange,
  readOnly,
  className,
}: {
  lines: readonly DecisionLine[]
  onLineChange?: (id: string, patch: LineDecisionPatch) => void
  readOnly?: boolean
  className?: string
}) {
  const { t } = usePreferences()
  const totals = computeDecisionTotals(lines)
  const editable = !readOnly && !!onLineChange
  const head = 'px-3 py-2 text-start align-bottom'
  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border bg-card', className)}>
      <table className="w-full min-w-[860px] border-collapse text-sm">
        <caption className="sr-only">{t('Estimate lines and payer decisions')}</caption>
        <thead className="bg-inset">
          <tr>
            <th scope="col" className={head}><BiLabel label="Description" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Qty" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Unit price" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Requested" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Decision" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Approved" size="sm" /></th>
            <th scope="col" className={head}><BiLabel label="Reason" size="sm" /></th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <Row key={line.id} line={line} editable={editable} onChange={(patch) => onLineChange?.(line.id, patch)} />
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-inset">
            <th scope="row" colSpan={3} className="px-3 py-3 text-start">
              <BiLabel label="Requested" size="md" />
            </th>
            <td className="px-3 py-3"><Money halalas={totals.requestedHalalas} className="font-bold text-heading" /></td>
            <th scope="row" className="px-3 py-3 text-start"><BiLabel label="Approved" size="md" /></th>
            <td colSpan={2} className="px-3 py-3">
              <Money halalas={totals.approvedHalalas} className="font-bold text-heading" />
              {totals.pendingCount > 0 ? (
                <span className="ms-3 text-xs text-muted">
                  {t('Lines still pending')}: <span dir="ltr" className="font-mono">{totals.pendingCount}</span>
                </span>
              ) : null}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function Row({ line, editable, onChange }: { line: DecisionLine; editable: boolean; onChange: (p: LineDecisionPatch) => void }) {
  const { t } = usePreferences()
  const needsReason = line.decision === 'adjusted' || line.decision === 'rejected'
  const reasonMissing = needsReason && !(line.reason ?? '').trim()
  const over = line.decision === 'adjusted' && (line.approvedHalalas ?? 0) >= line.totalHalalas
  const cell = 'px-3 py-2 align-top border-t border-border'
  const nameFor = (field: string) => `${field} · ${line.description}`
  return (
    <tr>
      <td className={cell}>
        <div className="flex flex-col gap-1">
          {line.descriptionAr && line.descriptionAr !== line.description ? (
            <span className="flex flex-col">
              <span lang="ar" className="text-body">{line.descriptionAr}</span>
              <span lang="en" className="text-xs text-muted">{line.description}</span>
            </span>
          ) : (
            <span className="text-body">{line.description}</span>
          )}
          <span className="flex flex-wrap items-center gap-2">
            <StatusChip variant="neutral">{t(TYPE_LABEL[line.type])}</StatusChip>
            {line.photoCount > 0 ? (
              <span className="text-xs text-muted">
                {t('Photos')}: <span dir="ltr" className="font-mono">{line.photoCount}</span>
              </span>
            ) : null}
          </span>
        </div>
      </td>
      <td className={cell}><span dir="ltr" className="font-mono">{line.qty}</span></td>
      <td className={cell}><Money halalas={line.unitHalalas} /></td>
      <td className={cell}><Money halalas={line.totalHalalas} className="font-semibold" /></td>
      <td className={cell}>
        {editable ? (
          <select
            aria-label={nameFor(t('Decision'))}
            value={line.decision}
            onChange={(e) => {
              const decision = e.target.value as PayerDecision
              onChange({
                decision,
                approvedHalalas: decision === 'adjusted' ? (line.approvedHalalas ?? line.totalHalalas) : null,
              })
            }}
            className={FIELD}
          >
            {DECISIONS.map((d) => (
              <option key={d} value={d}>{t(DECISION_LABEL[d])}</option>
            ))}
          </select>
        ) : (
          <StatusChip variant={DECISION_VARIANT[line.decision]}>{t(DECISION_LABEL[line.decision])}</StatusChip>
        )}
      </td>
      <td className={cell}>
        {line.decision === 'adjusted' && editable ? (
          <AmountField
            label={nameFor(t('Approved amount (SAR)'))}
            halalas={line.approvedHalalas}
            invalid={over}
            onCommit={(approvedHalalas) => onChange({ approvedHalalas })}
          />
        ) : (
          <Money halalas={lineApprovedHalalas(line)} />
        )}
        {over ? <p className="m-0 mt-1 text-xs text-orange-ink">{t('Must be lower than the requested amount')}</p> : null}
      </td>
      <td className={cell}>
        {needsReason && editable ? (
          <>
            <input
              type="text"
              aria-label={nameFor(t('Reason'))}
              aria-invalid={reasonMissing}
              value={line.reason ?? ''}
              onChange={(e) => onChange({ reason: e.target.value })}
              className={cn(FIELD, reasonMissing && 'border-salis-orange')}
            />
            {reasonMissing ? <p className="m-0 mt-1 text-xs text-orange-ink">{t('A reason is required')}</p> : null}
          </>
        ) : (
          <span className="text-body">{line.reason ?? '—'}</span>
        )}
      </td>
    </tr>
  )
}

/** A SAR amount field that commits whole halalas. The text the user is typing
 *  stays as typed; only a readable amount is passed up. */
function AmountField({
  label,
  halalas,
  invalid,
  onCommit,
}: {
  label: string
  halalas: number | null
  invalid: boolean
  onCommit: (halalas: number | null) => void
}) {
  const [draft, setDraft] = useState(halalas === null ? '' : fromHalalas(halalas).toFixed(2))
  return (
    <input
      type="text"
      inputMode="decimal"
      dir="ltr"
      aria-label={label}
      aria-invalid={invalid}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value)
        onCommit(toHalalas(e.target.value))
      }}
      className={cn(FIELD, 'font-mono', invalid && 'border-salis-orange')}
    />
  )
}
