import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { asciiDigits } from '@contract'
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
import { MonoId } from '@/components/ui/MonoId'
import { Modal } from '@/components/ui/Modal'
import { ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCreate, useUpdate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { asPatch } from '@/screens/registry/writes'
import { sellsBelowCost } from '@contract/rules/inventory'
import { useSession } from '@/providers/SessionProvider'
import { type Part, partRef, reservedOf, availableOf, costHalalasOf, priceHalalasOf } from './part-row'
import { checkReservation, checkReservationRelease } from './ledger'
import { type ReservationInput, type MovementApi } from './transport'
import { MovementHistory } from './ledger-views'
import {
  type MovementKind,
  MOVEMENT_KINDS,
  quantitySchema,
  MovementModal,
  asFormError,
  idempotencyKey,
} from './movement-modal'
import { BelowCostWarning, Figure } from './bits'

/* ─────────────────────────────────────────────────────── the part's ledger */

/** One part: what it holds, what may be done to it, and everything that has
 *  moved it. Opened from a row, and the only place a movement starts. */
export function PartLedgerModal({
  part,
  api,
  unavailable,
  mayEdit,
  onClose,
}: {
  part: Part
  api: MovementApi | null
  unavailable: string | null
  mayEdit: boolean
  onClose: () => void
}) {
  const { t } = usePreferences()
  const [kind, setKind] = useState<MovementKind | null>(null)
  // The reservation flow is a hold on `parts.reserved`, not a ledger entry, so
  // it opens its own dialog rather than one of the movement kinds.
  const [reservation, setReservation] = useState<ReservationAction | null>(null)
  const reserved = reservedOf(part)

  return (
    <>
      <Modal
        open
        onClose={onClose}
        variant="data"
        icon="Package"
        title={part.name}
        description={t('Stock on hand, and every movement that produced it.')}
        meta={<MonoId id={part.sku} to={`/parts/${encodeURIComponent(part.sku)}`} />}
        footer={
          <Button variant="subtle" size="lg" onClick={onClose}>
            {t('Close')}
          </Button>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5">
          <Figure label="On Hand" value={part.stock} />
          <Figure label="Reserved" value={reservedOf(part)} />
          <Figure label="Available" value={availableOf(part)} />
          <Figure label="Reorder At" value={part.reorder} />
        </div>

        {mayEdit ? (
          api ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {MOVEMENT_KINDS.map((option) => (
                  <Button
                    key={option.id}
                    variant="outline"
                    size="sm"
                    onClick={() => setKind(option)}
                  >
                    <Icon name={option.icon} size={14} />
                    {t(option.label)}
                  </Button>
                ))}
              </div>
              {/* Reserved and Available, honestly: a reservation holds stock
                  against open work without moving it, so consumption and
                  transfer see less than is on hand until the hold is released
                  or drawn down. */}
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setReservation('reserve')}>
                  <Icon name="Lock" size={14} />
                  {t('Reserve Stock')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(reserved ?? 0) <= 0}
                  onClick={() => setReservation('release')}
                >
                  <Icon name="RotateCcw" size={14} />
                  {t('Release Reservation')}
                </Button>
                {(reserved ?? 0) <= 0 ? (
                  <span className="text-[13px] text-muted">
                    {t('No stock is reserved on this part.')}
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <ReadOnlyNotice
              message={t(unavailable ?? 'The stock ledger cannot be reached from this build.')}
            />
          )
        ) : (
          <ReadOnlyNotice
            message={t('Read-only — your role can view stock but not record movements.')}
          />
        )}

        <MovementHistory
          part={part}
          api={api}
          unavailable={unavailable}
          emptyTitle="No movements recorded"
          emptyDescription="Nothing has moved this part's stock since it was opened."
          reconcile
        />
      </Modal>

      {kind && api ? (
        <MovementModal
          kind={kind}
          part={part}
          api={api}
          onClose={() => setKind(null)}
          onRecorded={() => setKind(null)}
        />
      ) : null}

      {reservation && api ? (
        <ReservationModal
          action={reservation}
          part={part}
          api={api}
          onClose={() => setReservation(null)}
          onDone={() => setReservation(null)}
        />
      ) : null}
    </>
  )
}

/* ─────────────────────────────────────────────────────────── reservations */

type ReservationAction = 'reserve' | 'release'

/** Hold stock against open work, or give a hold back.
 *
 *  A reservation is not a movement: it does not touch on-hand or the ledger, it
 *  moves `parts.reserved` so that `Available = OnHand − Reserved` falls without
 *  any stock leaving the shelf. The endpoints are their own
 *  (`POST`/`DELETE /inventory/:id/reservation`), guarded by `checkReservation`
 *  and its release counterpart — a hold may not exceed what is on hand, a
 *  release may not exceed the hold — and the client mirrors both so an
 *  impossible request is refused on the field before the round trip. */
function ReservationModal({
  action,
  part,
  api,
  onClose,
  onDone,
}: {
  action: ReservationAction
  part: Part
  api: MovementApi
  onClose: () => void
  onDone: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const ref = partRef(part)
  const reserved = reservedOf(part) ?? 0
  const available = availableOf(part) ?? part.stock - reserved
  const reserving = action === 'reserve'

  const form = useZodForm({
    schema: z.object({
      qty: quantitySchema,
      ref: z.string().trim().max(64, 'A reference can be at most 64 characters.'),
      reason: z.string().trim().max(500, 'A reason can be at most 500 characters.'),
    }),
    initial: { qty: '', ref: '', reason: '' },
    async onSubmit(values) {
      const qty = Number(values.qty)
      // The contract rules the server enforces, run early against the current
      // figures — the server still holds the row lock and decides.
      const failure = reserving
        ? checkReservation({ qty, onHand: part.stock, reserved })
        : checkReservationRelease({ qty, reserved })
      if (failure) throw new ServerValidationError({ [failure.field]: failure.message })

      const input: ReservationInput = {
        qty,
        ...(values.ref ? { ref: values.ref } : {}),
        ...(values.reason ? { reason: values.reason } : {}),
      }
      try {
        if (reserving) await api.reserve(ref, input)
        else await api.release(ref, input)
      } catch (error) {
        throw asFormError(error)
      }

      // A reservation changes `reserved`/`available` on the part row, not the
      // ledger, so it is the parts list that is re-read.
      await client.invalidateQueries({ queryKey: ['parts'] })
      toast.show({
        title: reserving ? t('Stock reserved') : t('Reservation released'),
        description: `${part.name}`,
      })
      onDone()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const projected = /^\d+$/.test(form.values.qty)
    ? reserved + (reserving ? Number(form.values.qty) : -Number(form.values.qty))
    : null

  return (
    <Modal
      open
      onClose={close}
      variant="lifecycle"
      icon={reserving ? 'Lock' : 'RotateCcw'}
      title={reserving ? 'Reserve Stock' : 'Release Reservation'}
      description={t(
        reserving
          ? 'Hold stock for open work. It stays on the shelf but leaves the available balance until it is consumed or released.'
          : 'Give a held reservation back to the available balance without moving any stock.'
      )}
      meta={
        <span dir="ltr" className="font-mono">
          {part.sku}
        </span>
      }
    >
      <Form form={form}>
        <FormErrorSummary />

        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded border border-border bg-inset px-3.5 py-2.5">
          <Figure label="On Hand" value={part.stock} />
          <Figure label="Reserved" value={reservedOf(part)} />
          <Figure label="Available" value={availableOf(part)} />
          {projected === null ? null : (
            <Figure label="Reserved After" value={projected} tone="blue" />
          )}
        </div>

        <Field
          name="qty"
          label={reserving ? 'Quantity To Reserve' : 'Quantity To Release'}
          required
          placeholder="0"
          hint={
            reserving
              ? `Whole units only. At most ${available} can be reserved.`
              : `Whole units only. At most ${reserved} can be released.`
          }
        />
        <Field
          name="ref"
          label={reserving ? 'Job Card / Order' : 'Reference'}
          hint={
            reserving
              ? 'The open work this stock is being held for.'
              : 'The hold being released, so it can be traced.'
          }
        />
        <Field
          name="reason"
          label="Reason"
          kind="textarea"
          rows={2}
          hint="Recorded on the reservation and in the audit log."
        />

        <FormActions>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label={reserving ? 'Reserve Stock' : 'Release Reservation'} />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ────────────────────────────────────────────────────────────── adding a part */

/** A typed cost in halalas, or `null` when the text is not an amount.
 *
 *  `parseSar` reads display text and answers zero for anything it cannot read.
 *  Here that would record "abc" as a cost of zero: free stock, and a part that
 *  no longer counts as unpriced. Arabic digits and separators are the same
 *  number, so they are read rather than refused. */
function typedCostHalalas(value: string): number | null {
  const text = asciiDigits(value.trim()).replace(/٫/g, '.').replace(/٬/g, ',')
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(text)) return null
  return Math.round(Number(text.replace(/,/g, '')) * 100)
}

const costSchema = z
  .string()
  .trim()
  .min(1, 'Enter the cost price.')
  .refine(
    (value) => value === '' || typedCostHalalas(value) !== null,
    'Enter the cost as a number of zero or more, such as 25.50.',
  )

const partSchema = z.object({
  name: z.string().trim().min(1, 'Enter the part name.').max(160),
  sku: z
    .string()
    .trim()
    .min(1, 'Enter the SKU.')
    .max(64, 'A SKU can be at most 64 characters.'),
  price: z
    .string()
    .trim()
    .min(1, 'Enter the sell price.')
    .refine(
      (value) => value === '' || typedCostHalalas(value) !== null,
      'Enter the amount in riyals, with at most two decimals.',
    ),
  cost: costSchema,
  reorder: z
    .string()
    .trim()
    .min(1, 'Enter the reorder point.')
    .regex(/^\d+$/, 'The reorder point must be a whole number of units.'),
  opening: z
    .string()
    .trim()
    .min(1, 'Enter the opening quantity.')
    .regex(/^\d+$/, 'The opening quantity must be a whole number of units.'),
})

/** Creating a part is the only place an opening quantity is ever set. Every
 *  later change to it is a movement, which is what makes the opening term of
 *  the §A11 equation a constant rather than something a screen can revise. */
export function AddPartModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const { fieldHidden } = useSession()
  const toast = useToast()
  const create = useCreate('parts')

  const form = useZodForm({
    schema: partSchema,
    initial: { name: '', sku: '', price: '', cost: '', reorder: '', opening: '' },
    async onSubmit(values) {
      try {
        await create.mutateAsync({
          input: {
            name: values.name,
            sku: values.sku,
            priceHalalas: typedCostHalalas(values.price) ?? undefined,
            /* What the books value a unit at. A part with no cost on record
             * cannot be valued when it moves, so its stock never reaches the
             * chart of accounts — the cost is recorded here, once, for the
             * movements that follow. */
            costHalalas: typedCostHalalas(values.cost) ?? undefined,
            reorderLevel: Number(values.reorder),
            openingStock: Number(values.opening),
            backorderable: false,
          } as Partial<Part>,
          options: { idempotencyKey: idempotencyKey() },
        })
      } catch (error) {
        throw asFormError(error)
      }
      toast.show({ title: t('Part added'), description: values.name })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const belowCost =
    !fieldHidden('Part cost / margin') &&
    sellsBelowCost(typedCostHalalas(form.values.price), typedCostHalalas(form.values.cost))

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon="Plus"
      title={t('Add Part')}
      description={t('A new part starts at its opening quantity. Everything after that is a movement.')}
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Part Name" required placeholder={t('Oil Filter (Toyota)')} />
        <Field name="sku" label="SKU" required placeholder={t('OF-TY-118')} />
        <Field name="price" label="Sell Price" kind="currency" required />
        <Field
          name="cost"
          label="Cost Price"
          kind="currency"
          required
          hint="What the books value a unit at. Stock movements are valued at this cost and reach the chart of accounts at this amount. A part cannot be added without one: an unpriced part's stock never reaches the accounts."
        />
        {belowCost ? <BelowCostWarning /> : null}
        <Field
          name="reorder"
          label="Reorder At"
          required
          hint="The level at which this part shows in Alerts."
        />
        <Field
          name="opening"
          label="Opening Quantity"
          required
          hint="Whole units on the shelf today. It cannot be edited later — correct it with an adjustment."
        />
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Add Part" />
        </FormActions>
      </Form>
    </Modal>
  )
}

/* ──────────────────────────────────────────────────────────── pricing a part */

const partCostSchema = z.object({ cost: costSchema })

/** Sets (or corrects) a part's cost.
 *
 *  Parts already in the catalogue may predate the rule that every part carries
 *  a cost. Their stock cannot be valued until a person types the cost here, and
 *  the migration that makes the column NOT NULL cannot run while any part is
 *  still unpriced. A saved part always has a cost, so an empty field is
 *  refused; zero is a fact a person may state. */
export function SetPartCostModal({ part, onClose }: { part: Part; onClose: () => void }) {
  const { t } = usePreferences()
  const { fieldHidden } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const update = useUpdate('parts')
  const existing = costHalalasOf(part)

  const form = useZodForm({
    schema: partCostSchema,
    initial: { cost: existing === null ? '' : String(existing / 100) },
    async onSubmit(values) {
      try {
        await update.mutateAsync({
          id: part._id ?? part.sku,
          patch: asPatch<Part>({ costHalalas: typedCostHalalas(values.cost) ?? undefined }),
          options: part._version !== undefined ? { version: part._version } : undefined,
        })
      } catch (error) {
        throw asFormError(error)
      }
      /* The stock value and its count of unpriced parts are the server's
       * figures, on a query of their own, and this cost changes both. */
      void client.invalidateQueries({ queryKey: ['inventory', 'valuation'] })
      toast.show({ title: t('Cost saved'), description: `${part.name} · ${values.cost} SAR` })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = useCallback(() => {
    void confirmDiscard().then((ok) => {
      if (ok) onClose()
    })
  }, [confirmDiscard, onClose])

  const belowCost =
    !fieldHidden('Part cost / margin') &&
    !fieldHidden('Supplier purchase price') &&
    sellsBelowCost(priceHalalasOf(part), typedCostHalalas(form.values.cost))

  return (
    <Modal
      open
      onClose={close}
      variant="crud"
      icon="Coins"
      title={t('Set Part Cost')}
      description={`${part.name} · ${part.sku}`}
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="cost"
          label="Cost Price"
          kind="currency"
          required
          hint="What the books value a unit at. A part cannot be saved without a cost: the stock it holds is valued at this amount and reaches the chart of accounts at this amount."
        />
        {belowCost ? <BelowCostWarning /> : null}
        <FormActions note>
          <Button variant="subtle" size="lg" onClick={close} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <SubmitButton label="Save Cost" />
        </FormActions>
      </Form>
    </Modal>
  )
}
