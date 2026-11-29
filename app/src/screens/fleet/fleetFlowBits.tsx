import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/ui/States'
import { ReadError as SharedReadError } from '@/screens/parts/partsFlowBits'
import { FLEET_FLOW_MESSAGES, rules, type FleetFlowMessageKey, type LineType } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { fleetRefusal, RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas, toHalalas } from '@/screens/finance/money'

/** What G1–G4, F1–F3 and X1 share: the contract's wording in the session's
 *  language, a refusal drawn as a blocking alert, the states a screen shows
 *  when there is no server or a read fails, a table's stacked card for narrow
 *  screens, and the line editor a revision and an extra-work request use. */

export { useErrorText, useRefusalText } from '@/screens/parts/partsFlowBits'

/** Retry a failed read only when the server could not have answered otherwise:
 *  a 404, 403 or other 4xx is the answer, and retrying it only keeps the
 *  skeleton on screen. */
export function fleetRetry(count: number, error: unknown): boolean {
  if (error instanceof RepositoryError && error.status !== undefined && error.status >= 400 && error.status < 500) return false
  return count < 2
}

/** A failed read. A 404 on a record the person opened is "not found" with a way
 *  back to its list, in both languages; every other failure is the shared
 *  retry state. */
export function ReadError({
  error,
  onRetry,
  title,
  backTo,
  backLabel = 'Back to the list',
}: {
  error: unknown
  onRetry: () => void
  title: string
  backTo?: string
  backLabel?: string
}) {
  const { t } = usePreferences()
  if (backTo && error instanceof RepositoryError && error.status === 404) {
    return (
      <div data-testid="fleet-not-found">
        <EmptyState
          icon="SearchX"
          title="This record was not found"
          description="This record does not exist, or it belongs to another workshop."
          action={
            <Link
              to={backTo}
              className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-strong bg-card px-5 text-sm font-semibold text-heading no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              {t(backLabel)}
            </Link>
          }
        />
      </div>
    )
  }
  return <SharedReadError error={error} onRetry={onRetry} title={title} />
}

/** The contract's wording for a named refusal, in the session's language. Used
 *  where the screen knows the rule without a server answer in hand. */
export function useFleetMessage(): (key: FleetFlowMessageKey) => string {
  const { rtl } = usePreferences()
  return (key) => (rtl ? FLEET_FLOW_MESSAGES[key].ar : FLEET_FLOW_MESSAGES[key].en)
}

/** A contract label that carries both languages, in the session's language. */
export function useLocalized(): (message: { en: string; ar: string }) => string {
  const { rtl } = usePreferences()
  return (message) => (rtl ? message.ar : message.en)
}

/** A refusal the person acts on, as a blocking orange alert. The text is the
 *  server's, in both languages, so it is never a copy kept in step here. */
export function FleetRefusalAlert({ error, title }: { error: unknown; title?: string }) {
  const { t, rtl } = usePreferences()
  const refusal = fleetRefusal(error)
  if (!refusal) return null
  return (
    <div data-testid={`fleet-refusal-${refusal.kind}`}>
      <Alert variant="warning" title={t(title ?? 'Blocked')}>
        <p className="m-0">{rtl ? refusal.messages.ar : refusal.messages.en}</p>
      </Alert>
    </div>
  )
}

/** A failed write that is not a named refusal: one translated line, or the
 *  server's own localized wording. Never the server's English `message`. */
export function WriteError({ error, title, text }: { error: unknown; title: string; text: (error: unknown) => string }) {
  const { t } = usePreferences()
  if (!error) return null
  if (fleetRefusal(error)) return <FleetRefusalAlert error={error} />
  return (
    <Alert variant="error" title={t(title)}>
      {text(error)}
    </Alert>
  )
}

/** Shown where the build has no API: the flow is a set of server records, so
 *  there is nothing honest to draw. */
export function FleetFlowUnavailable() {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-2" data-testid="fleet-flow-unavailable">
      <h2 className="m-0 font-display text-xl font-bold text-heading">{t('The fleet flow needs the server')}</h2>
      <p className="m-0 text-sm text-muted">
        {t('This build is not connected to a SALIS AUTO server, so no fleet record can be read or changed here.')}
      </p>
    </Card>
  )
}

/** Below the table breakpoint a row becomes a card: each column's header over
 *  its cell, so nothing sits past the edge of a narrow screen. */
export function stackedCard<TRow>(columns: readonly Column<TRow>[], t: (key: string) => string) {
  return (row: TRow) => (
    <dl className="m-0 flex flex-col gap-3">
      {columns.map((column) => (
        <div key={column.key ?? column.header} className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t(column.header)}</dt>
          <dd className="m-0 min-w-0">{column.cell(row) as ReactNode}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A checkbox kept at its normal size inside a row that is at least 44px tall. */
export function CheckRow({
  checked,
  onChange,
  label,
  disabled,
  ariaLabel,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  ariaLabel?: string
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2">
      <input
        type="checkbox"
        className="size-5 shrink-0"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.checked)}
      />
      <BiLabel label={label} size="sm" />
    </label>
  )
}

/** A labelled field row. */
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const { t } = usePreferences()
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <BiLabel label={label} size="sm" />
      {children}
      {hint ? <span className="text-xs text-muted">{t(hint)}</span> : null}
    </label>
  )
}

/** The translated reason a read failed, for a screen's ErrorState. */
export function isNotFound(error: unknown): boolean {
  return error instanceof RepositoryError && error.status === 404
}

/* ───────────────────────────────────────────── the estimate line editor */

export interface EditableLine {
  type: LineType
  description: string
  qty: string
  unit: string
}

export const BLANK_LINE: EditableLine = { type: 'labour', description: '', qty: '1', unit: '' }

const TYPE_LABEL: Record<LineType, string> = { part: 'Part', labour: 'Labour', paint: 'Paint' }

function parsedQty(line: EditableLine): number | null {
  const n = Number(line.qty)
  return Number.isFinite(n) && n >= 0.01 && n <= 100000 ? n : null
}

/** Editable estimate lines with a computed total. The total is the contract's
 *  line rule summed (`rules.versionLineTotal`), never a typed figure; the
 *  server computes its own and answers with it. */
export function lineTotals(lines: readonly EditableLine[]): number[] {
  return lines.map((line) => {
    const qty = parsedQty(line)
    const unit = toHalalas(line.unit)
    return qty === null || unit === null ? 0 : rules.versionLineTotal({ qty, unitHalalas: unit })
  })
}

export function linesComplete(lines: readonly EditableLine[]): boolean {
  return (
    lines.length > 0 &&
    lines.every((line) => line.description.trim() !== '' && parsedQty(line) !== null && (toHalalas(line.unit) ?? -1) >= 0 && line.unit.trim() !== '')
  )
}

export function toVersionLines(lines: readonly EditableLine[]) {
  return lines.map((line) => ({
    type: line.type,
    description: line.description.trim(),
    qty: parsedQty(line) ?? 1,
    unitHalalas: toHalalas(line.unit) ?? 0,
  }))
}

export function seedLines(
  source: readonly { type: LineType; description: string; qty: number; unitHalalas: number }[],
): EditableLine[] {
  return source.map((line) => ({
    type: line.type,
    description: line.description,
    qty: String(line.qty),
    unit: fromHalalas(line.unitHalalas).toFixed(2),
  }))
}

export function FleetLinesEditor({
  initial,
  submitLabel,
  noteLabel,
  noteRequired,
  busy,
  onSubmit,
  onCancel,
}: {
  initial: readonly EditableLine[]
  submitLabel: string
  noteLabel: string
  noteRequired?: boolean
  busy: boolean
  onSubmit: (lines: ReturnType<typeof toVersionLines>, note: string) => void
  onCancel: () => void
}) {
  const { t } = usePreferences()
  const [lines, setLines] = useState<EditableLine[]>(initial.length > 0 ? [...initial] : [{ ...BLANK_LINE }])
  const [note, setNote] = useState('')
  const patch = (index: number, change: Partial<EditableLine>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...change } : line)))
  const ready = linesComplete(lines) && (!noteRequired || note.trim() !== '')
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) onSubmit(toVersionLines(lines), note.trim())
      }}
    >
      {lines.map((line, index) => (
        <fieldset key={index} className="m-0 grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[8rem_2fr_6rem_9rem_auto]">
          <legend className="px-1 text-xs text-muted">
            {t('Line')} {index + 1}
          </legend>
          <Field label="Type">
            <Select value={line.type} onChange={(event) => patch(index, { type: event.target.value as LineType })}>
              {(['part', 'labour', 'paint'] as const).map((type) => (
                <option key={type} value={type}>
                  {t(TYPE_LABEL[type])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description">
            <Input value={line.description} maxLength={300} onChange={(event) => patch(index, { description: event.target.value })} />
          </Field>
          <Field label="Quantity">
            <Input dir="ltr" inputMode="decimal" value={line.qty} onChange={(event) => patch(index, { qty: event.target.value })} />
          </Field>
          <Field label="Unit price (SAR, before VAT)">
            <Input dir="ltr" inputMode="decimal" className="font-mono" value={line.unit} onChange={(event) => patch(index, { unit: event.target.value })} />
          </Field>
          {lines.length > 1 ? (
            <Button variant="ghost" className="self-end" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
              {t('Remove')}
            </Button>
          ) : null}
        </fieldset>
      ))}
      <div>
        <Button variant="secondary" onClick={() => setLines((current) => [...current, { ...BLANK_LINE }])}>
          {t('Add a line')}
        </Button>
      </div>
      <section aria-label={t('Total')}>
        <MoneySummary lines={lineTotals(lines)} />
      </section>
      <Field label={noteLabel}>
        <Textarea value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={!ready}>
          <BiLabel label={submitLabel} size="sm" inline className="[&>span]:text-inherit" />
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  )
}
