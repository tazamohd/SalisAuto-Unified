import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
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
import { parseSar } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part, partRef, reservedOf, availableOf, backorderableOf } from './part-row'
import { type MovementType, movementDelta, checkMovement } from './ledger'
import { type MovementApi } from './transport'
import { Figure } from './bits'

/* ══════════════════════════════════════════════════ recording a movement */

export interface MovementKind {
  id: string
  type: MovementType
  /** Button and dialog title. */
  label: string
  title: string
  description: string
  icon: string
  /** What the reference field is called for this kind of movement. */
  refLabel: string
  refHint: string
  quantityLabel: string
  reasonRequired?: boolean
  destructive?: boolean
  needsBranch?: boolean
  /** Shown under the quantity field when the endpoint constrains this kind. */
  note?: string
  /** A consequence of recording this movement that the operator has to know
   *  before deciding, not after. Shown in the dialog, not buried in a hint. */
  warning?: string
  /** Whether this kind can draw its quantity down from a held reservation. Only
   *  a consumption may (contract `movementCreate`), and the modal offers the
   *  choice only when there is a reservation to draw on. */
  allowFromReservation?: boolean
  /** Whether this kind may state the cost of what it moves in.
   *
   *  Only the kinds that bring stock *in* may: the price paid for a receipt
   *  and the value of what came back are facts about the movement. Stock that
   *  leaves the shelf is released at the cost the books already carry, so the
   *  person issuing it does not get to choose the cost of sales. */
  mayStateUnitCost?: boolean
}

/** The movement kinds the API can record.
 *
 *  Seven of them, one per `movementType` (`packages/contract/src/entities/part.ts`).
 *  `return` is its own kind so a customer or job return is booked as Returned,
 *  never folded into Received; `adjust_down` is the signed counterpart to
 *  `adjust`, its quantity kept positive with the type carrying the sign (the
 *  server refuses a negative quantity). Both were added when the server closed
 *  F-017; a reservation is not here because it is a hold, not a ledger entry —
 *  it has its own endpoint and its own control on the ledger dialog. */
export const MOVEMENT_KINDS: readonly MovementKind[] = [
  {
    id: 'receive',
    type: 'in',
    label: 'Receive Stock',
    title: 'Receive Stock',
    description: 'Book received stock against this part. On hand rises by the quantity received.',
    icon: 'ArrowDown',
    refLabel: 'Purchase Order / Delivery Note',
    refHint: 'The document this delivery arrived against, so the receipt can be traced.',
    quantityLabel: 'Quantity Received',
    mayStateUnitCost: true,
  },
  {
    id: 'consume',
    type: 'out',
    label: 'Consume',
    title: 'Consume Stock',
    description: 'Issue stock to a job card. Only unreserved stock can be consumed, unless the consumption draws on a reservation.',
    icon: 'ArrowUp',
    refLabel: 'Job Card',
    refHint: 'The job this stock was issued to.',
    quantityLabel: 'Quantity Consumed',
    allowFromReservation: true,
  },
  {
    id: 'transfer',
    type: 'transfer',
    label: 'Transfer',
    title: 'Transfer Stock',
    description: 'Move stock from this branch’s shelf to another branch’s, in one step.',
    icon: 'ArrowLeftRight',
    refLabel: 'Transfer Note',
    refHint: 'The transfer document, so both branches can reconcile against it.',
    quantityLabel: 'Quantity Transferred',
    needsBranch: true,
    reasonRequired: true,
  },
  {
    id: 'return',
    type: 'return',
    label: 'Return to Stock',
    title: 'Return to Stock',
    description: 'Book a part returned from a job or a customer back onto the shelf. Recorded as Returned, never as receiving, so the receiving total stays honest.',
    icon: 'RotateCcw',
    refLabel: 'Return Authorisation / Credit Note',
    refHint: 'The return this stock came back against, so the credit can be traced.',
    quantityLabel: 'Quantity Returned',
    reasonRequired: true,
    mayStateUnitCost: true,
  },
  {
    id: 'adjust',
    type: 'adjust',
    label: 'Adjust Up',
    title: 'Adjust Count Up',
    description: 'Correct the recorded quantity upward after a physical count found more than the books show.',
    icon: 'SlidersHorizontal',
    refLabel: 'Count Sheet',
    refHint: 'The stock count this correction came from.',
    quantityLabel: 'Quantity To Add',
    reasonRequired: true,
    mayStateUnitCost: true,
  },
  {
    id: 'adjust_down',
    type: 'adjust_down',
    label: 'Adjust Down',
    title: 'Adjust Count Down',
    description: 'Correct the recorded quantity downward after a physical count found fewer than the books show.',
    icon: 'Minus',
    refLabel: 'Count Sheet',
    refHint: 'The stock count this correction came from.',
    quantityLabel: 'Quantity To Remove',
    reasonRequired: true,
    note: 'Quantity stays positive — the correction subtracts it. A count cannot take stock below zero.',
  },
  {
    id: 'damage',
    type: 'damage',
    label: 'Record Damage',
    title: 'Record Damaged Stock',
    description: 'Write off stock that can no longer be sold or fitted.',
    icon: 'AlertTriangle',
    refLabel: 'Incident Reference',
    refHint: 'The report this write-off was raised under.',
    quantityLabel: 'Quantity Damaged',
    reasonRequired: true,
    destructive: true,
  },
]

/** Positive whole numbers only. A float in a stock count is not a rounding
 *  problem, it is a quantity nobody can pick off a shelf. */
export const quantitySchema = z
  .string()
  .trim()
  .min(1, 'Enter a quantity.')
  .regex(/^\d+$/, 'Quantity must be a whole number of units.')
  .refine((value) => Number(value) >= 1, 'Quantity must be at least one unit.')
  .refine((value) => Number(value) <= 1_000_000, 'That is larger than a single movement can be.')

/** What one unit is worth, in riyals as the operator types it. Empty means
 *  "not stated", which is different from zero: the part's recorded cost is
 *  used instead, and a part with neither cannot be valued at all. */
export const unitCostSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || (!Number.isNaN(parseSar(value)) && parseSar(value) >= 0),
    'Enter a cost of zero or more.',
  )

function movementSchema(kind: MovementKind) {
  return z.object({
    qty: quantitySchema,
    ref: z.string().trim().max(64, 'A reference can be at most 64 characters.'),
    reason: kind.reasonRequired
      ? z.string().trim().min(1, 'Say why this movement was made.').max(500)
      : z.string().trim().max(500, 'A reason can be at most 500 characters.'),
    // The contract takes a branch ULID, and nothing in the client can list
    // branches to choose from — so it is entered, and checked here exactly as
    // `packages/contract/src/primitives.ts` checks it. A friendly branch name
    // would be refused by the server, which is a worse experience than being
    // told the shape up front.
    toBranchId: kind.needsBranch
      ? z
          .string()
          .trim()
          .min(1, 'Enter the destination branch id.')
          .length(26, 'A branch id is 26 characters.')
          .regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/, 'That is not a branch id.')
      : z.string().trim(),
    unitCost: kind.mayStateUnitCost ? unitCostSchema : z.string().trim(),
  })
}

export function MovementModal({
  kind,
  part,
  api,
  onClose,
  onRecorded,
}: {
  kind: MovementKind
  part: Part
  api: MovementApi
  onClose: () => void
  onRecorded: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const ref = partRef(part)
  const reserved = reservedOf(part) ?? 0
  const backorderable = backorderableOf(part)

  // A consumption may draw its quantity from a held reservation, which lifts the
  // unreserved-balance bound and replaces it with the reservation's own — but
  // only when there is a reservation to draw on, so it is offered only then.
  const canDrawReservation = kind.allowFromReservation === true && reserved > 0
  const [fromReservation, setFromReservation] = useState(false)

  const schema = useMemo(() => movementSchema(kind), [kind])

  const form = useZodForm({
    schema,
    initial: { qty: '', ref: '', reason: '', toBranchId: '', unitCost: '' },
    async onSubmit(values) {
      const qty = Number(values.qty)
      const drawsReservation = canDrawReservation && fromReservation
      // What one unit is worth, when the movement states it. Left out of the
      // request entirely when it is empty, so the part's recorded cost is
      // used instead.
      const unitCostHalalas = values.unitCost.trim()
        ? Math.round(parseSar(values.unitCost) * 100)
        : undefined
      // The same rule the endpoint applies, run early so an impossible movement
      // is refused on the field rather than as a round trip. The server still
      // decides: it holds the row lock and the current quantity.
      const failure = checkMovement({
        type: kind.type,
        qty,
        onHand: part.stock,
        reserved,
        backorderable,
        fromReservation: drawsReservation,
      })
      if (failure) throw new ServerValidationError({ [failure.field]: failure.message })

      try {
        await api.record(
          ref,
          {
            type: kind.type,
            qty,
            ...(values.ref ? { ref: values.ref } : {}),
            ...(values.reason ? { reason: values.reason } : {}),
            ...(values.toBranchId ? { toBranchId: values.toBranchId } : {}),
            ...(drawsReservation ? { fromReservation: true } : {}),
            ...(unitCostHalalas !== undefined ? { unitCostHalalas } : {}),
          },
          // One key per submission attempt, so the retry of a request that
          // timed out is replayed rather than received twice.
          idempotencyKey()
        )
      } catch (error) {
        throw asFormError(error)
      }

      await client.invalidateQueries({ queryKey: ['inventory-movements', ref] })
      await client.invalidateQueries({ queryKey: ['parts'] })
      toast.show({
        title: t('Movement recorded'),
        description: `${t(kind.label)} — ${part.name}`,
      })
      onRecorded()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const projected = /^\d+$/.test(form.values.qty)
    ? part.stock + movementDelta(kind.type, Number(form.values.qty))
    : null

  return (
    <Modal
      open
      onClose={close}
      variant="lifecycle"
      icon={kind.icon}
      destructive={kind.destructive}
      title={kind.title}
      description={t(kind.description)}
      meta={
        <span dir="ltr" className="font-mono">
          {part.sku}
        </span>
      }
    >
      <Form form={form}>
        <FormErrorSummary />

        {kind.warning ? (
          <p
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-3.5 py-3 text-[13px] text-body"
          >
            <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
            {t(kind.warning)}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5">
          <Figure label="On Hand" value={part.stock} />
          <Figure label="Reserved" value={reservedOf(part)} />
          <Figure label="Available" value={availableOf(part)} />
          {projected === null ? null : (
            <Figure label="After This Movement" value={projected} tone="blue" />
          )}
        </div>

        <Field
          name="qty"
          label={kind.quantityLabel}
          required
          placeholder="0"
          hint={kind.note ?? 'Whole units only.'}
        />
        {kind.mayStateUnitCost ? (
          <Field
            name="unitCost"
            label="Unit Cost"
            kind="currency"
            placeholder="0.00"
            hint="What one unit is worth. The movement is valued at this, and reaches the chart of accounts at this amount. Left empty, the part's recorded cost is used."
          />
        ) : null}
        {canDrawReservation ? (
          <label className="flex cursor-pointer items-start gap-2.5 rounded border border-border bg-inset px-3.5 py-2.5 text-[13px] text-body">
            <input
              type="checkbox"
              checked={fromReservation}
              onChange={(event) => setFromReservation(event.target.checked)}
              className="mt-0.5 h-4 w-4 flex-shrink-0 accent-salis-blue"
            />
            <span>
              {t('Draw this consumption from the held reservation.')}{' '}
              <span dir="ltr" className="font-mono text-muted">
                {reserved}
              </span>{' '}
              {t('units are reserved; a draw is bounded by that, and releases the hold as it goes.')}
            </span>
          </label>
        ) : null}
        {kind.needsBranch ? (
          <Field
            name="toBranchId"
            label="Destination Branch Id"
            required
            placeholder="01JB7KQ2M4N8P0R2T4V6X8Z0AB"
            hint="Entered rather than chosen: no endpoint lists branches yet, and the API records the destination as a branch id."
          />
        ) : null}
        <Field name="ref" label={kind.refLabel} hint={kind.refHint} />
        <Field
          name="reason"
          label="Reason"
          kind="textarea"
          rows={2}
          required={kind.reasonRequired}
          hint="Recorded on the movement and in the audit log."
        />

        <FormActions note={kind.reasonRequired}>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label={kind.label} />
        </FormActions>
      </Form>
    </Modal>
  )
}

/** Turns a rejected request into something the form can show.
 *
 *  A field the server names becomes a field error; a permission or rule
 *  refusal becomes the form-level message, in the server's own words — it knows
 *  why (an approval ceiling, a segregation-of-duties pairing) and the client
 *  does not. */
export function asFormError(error: unknown, rtl?: boolean): Error {
  if (!(error instanceof RepositoryError)) {
    return error instanceof Error ? error : new Error('The request failed.')
  }
  /* The server's bilingual pair, in the session's language, when it sent one —
   * a duplicate SKU's 409 does (audit H4/B1). Without `rtl` the English text
   * shows, as before. */
  const message = error.messages ? (rtl ? error.messages.ar : error.messages.en) : error.message
  if (error.field) return new ServerValidationError({ [error.field]: message })
  if (error.code === 'forbidden') {
    return new ServerValidationError({}, message)
  }
  return new Error(message)
}

export function idempotencyKey(): string {
  const globalCrypto = globalThis.crypto as Crypto | undefined
  if (globalCrypto?.randomUUID) return globalCrypto.randomUUID()
  return `mv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}
