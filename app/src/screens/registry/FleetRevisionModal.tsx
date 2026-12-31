import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { fleetVersionCreate, type FleetPricingTier } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { typedHalalas } from '@/screens/finance/money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, serverFieldError } from './writes'
import { RepositoryError, actionFailureMessage, proposeFleetVersion } from '../crm/api'
import { zodIssueMessage } from '@/lib/errorMessage'

/** Propose a revision of a fleet contract (MM-06).
 *
 *  A revision is a **proposal**: it is written to the contract's history and
 *  waits there until somebody else approves it. Nothing here changes the
 *  live contract — the live terms move when the revision is approved, which
 *  is a separate action on a separate screen.
 *
 *  The price bands and the downtime promises are lists, so they are built here
 *  rather than through the flat field set: a band is a row, and a row can be
 *  added and removed. What is submitted is validated by the same
 *  `fleetVersionCreate` the server uses, so the screen cannot send a band the
 *  API would refuse.
 */

const BASIS_OPTIONS = [
  { value: 'per_visit', label: 'Per Visit' },
  { value: 'per_vehicle', label: 'Per Vehicle' },
  { value: 'per_vehicle_month', label: 'Per Vehicle / Month' },
  { value: 'per_hour', label: 'Per Hour' },
  { value: 'per_km', label: 'Per Kilometre' },
] as const

const REPAIR_CLASS_OPTIONS = [
  { value: 'standard', label: 'Standard Repair' },
  { value: 'major', label: 'Major Repair' },
] as const

/** One band as the form holds it: the strings, before halalas. */
interface BandDraft {
  key: number
  code: string
  label: string
  basis: string
  price: string
  fromUnits: string
  toUnits: string
}

interface TargetDraft {
  key: number
  repairClass: string
  maxDowntimeHours: string
}

let nextKey = 1

/** What the form holds: display strings. What the API takes is halalas and
 *  ISO dates, and that conversion happens once, on submit, where the contract
 *  schema checks the result. */
const revisionForm = z.object({
  summary: z.string(),
  contractValue: z.string().refine((text) => !text.trim() || typedHalalas(text) !== null, {
    message: 'Enter an amount such as 450 or 450.00, or leave it empty.',
  }),
  contractEndDate: z.string(),
})

type RevisionFormValues = z.infer<typeof revisionForm>

const newBand = (): BandDraft => ({
  key: nextKey++,
  code: '',
  label: '',
  basis: 'per_visit',
  price: '',
  fromUnits: '',
  toUnits: '',
})

const newTarget = (): TargetDraft => ({
  key: nextKey++,
  repairClass: 'standard',
  maxDowntimeHours: '',
})

export function FleetRevisionModal({
  open,
  onClose,
  fleetRef,
  fleetName,
}: {
  open: boolean
  onClose: () => void
  /** The fleet's ULID or its business id — the route accepts either. */
  fleetRef: string
  fleetName: string
}) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const [bands, setBands] = useState<BandDraft[]>([])
  const [targets, setTargets] = useState<TargetDraft[]>([])

  const form = useZodForm({
    schema: revisionForm,
    initial: {
      summary: '',
      contractValue: '',
      contractEndDate: '',
    } satisfies RevisionFormValues,
    async onSubmit(values) {
      /* The bands and the promises are turned into the shape the contract
       * expects — integer halalas, integer units, and only the fields that
       * were actually filled in. */
      if (bands.some((band) => band.price.trim() && typedHalalas(band.price) === null)) {
        throw new Error(t('Enter the amount in riyals, with at most two decimals.'))
      }
      const tiers: FleetPricingTier[] = bands
        .filter((band) => band.code.trim() && band.label.trim() && band.price.trim())
        .map((band) => ({
          code: band.code.trim(),
          label: band.label.trim(),
          basis: band.basis as FleetPricingTier['basis'],
          unitPriceHalalas: typedHalalas(band.price) ?? 0,
          ...(band.fromUnits.trim() ? { fromUnits: Number(band.fromUnits.trim()) } : {}),
          ...(band.toUnits.trim() ? { toUnits: Number(band.toUnits.trim()) } : {}),
        }))
      const slaTargets = targets
        .filter((target) => target.maxDowntimeHours.trim())
        .map((target) => ({
          repairClass: target.repairClass as 'standard' | 'major',
          maxDowntimeHours: Number(target.maxDowntimeHours.trim()),
        }))

      const body = {
        ...(values.summary?.trim() ? { summary: values.summary.trim() } : {}),
        ...(values.contractValue?.trim()
          ? { contractValueHalalas: typedHalalas(values.contractValue) ?? undefined }
          : {}),
        ...(values.contractEndDate?.trim() ? { contractEndDate: values.contractEndDate.trim() } : {}),
        ...(tiers.length ? { tiers } : {}),
        ...(slaTargets.length ? { slaTargets } : {}),
      }

      const parsed = fleetVersionCreate.safeParse(body)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        throw new Error(zodIssueMessage(issue, language) || t('The revision could not be proposed.'))
      }

      try {
        await proposeFleetVersion(fleetRef, parsed.data)
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw new Error(
          cause instanceof RepositoryError
            ? actionFailureMessage(cause, t('The revision could not be proposed.'))
            : t('The revision could not be proposed.'),
        )
      }

      /* The history and the metrics both changed server-side. */
      void client.invalidateQueries({ queryKey: ['fleet-versions', fleetRef] })
      void client.invalidateQueries({ queryKey: ['fleet-metrics', fleetRef] })
      toast.show({
        title: t('Revision proposed'),
        description: `${t('It waits for an approver before it changes anything.')} — ${fleetName}`,
      })
      onClose()
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="crud"
      icon="ScrollText"
      title={t('Propose a revision')}
      dismissible={!form.pending}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Proposing...') : t('Propose a revision')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form} className="gap-4">
        <FormErrorSummary />
        <p className="m-0 text-[13px] text-muted">
          {t('A revision is a proposal. It waits in the contract’s history until an approver accepts it.')}
        </p>
        <Field name="summary" label="What this revision changes" kind="text" required />
        <Field name="contractValue" label="New contract value" kind="currency" placeholder="240,000" />
        <Field name="contractEndDate" label="New end date" kind="date" />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-action text-xs font-medium text-heading">{t('Price bands')}</span>
            <Button
              size="sm"
              variant="subtle"
              onClick={() => setBands((current) => [...current, newBand()])}
              disabled={form.pending}
            >
              <Icon name="Plus" size={14} />
              {t('Add a band')}
            </Button>
          </div>
          {bands.length === 0 ? (
            <p className="m-0 text-[12px] text-muted">
              {t('No price bands in this revision. The contract keeps the bands it has.')}
            </p>
          ) : null}
          {bands.map((band, index) => (
            <div
              key={band.key}
              className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium text-body">
                  {t('Band')} {index + 1}
                </span>
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => setBands((current) => current.filter((row) => row.key !== band.key))}
                  disabled={form.pending}
                >
                  {t('Remove')}
                </Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">{t('Code')}</span>
                  <Input
                    value={band.code}
                    dir="ltr"
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, code: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">{t('Label')}</span>
                  <Input
                    value={band.label}
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, label: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">{t('Priced per')}</span>
                  <select
                    value={band.basis}
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, basis: event.target.value } : row,
                        ),
                      )
                    }
                    className="h-12 w-full rounded border bg-inset px-3 font-action text-sm text-heading outline-none focus:border-salis-blue"
                  >
                    {BASIS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">
                    {t('Unit price')}
                  </span>
                  <Input
                    value={band.price}
                    dir="ltr"
                    invalid={band.price.trim() !== '' && typedHalalas(band.price) === null}
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, price: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">
                    {t('From unit')}
                  </span>
                  <Input
                    value={band.fromUnits}
                    dir="ltr"
                    inputMode="numeric"
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, fromUnits: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">
                    {t('To unit (exclusive)')}
                  </span>
                  <Input
                    value={band.toUnits}
                    dir="ltr"
                    inputMode="numeric"
                    onChange={(event) =>
                      setBands((current) =>
                        current.map((row) =>
                          row.key === band.key ? { ...row, toUnits: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-action text-xs font-medium text-heading">
              {t('Downtime promises')}
            </span>
            <Button
              size="sm"
              variant="subtle"
              onClick={() => setTargets((current) => [...current, newTarget()])}
              disabled={form.pending}
            >
              <Icon name="Plus" size={14} />
              {t('Add a promise')}
            </Button>
          </div>
          {targets.length === 0 ? (
            <p className="m-0 text-[12px] text-muted">
              {t('No promise in this revision. The contract keeps the ones it has.')}
            </p>
          ) : null}
          {targets.map((target, index) => (
            <div
              key={target.key}
              className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium text-body">
                  {t('Promise')} {index + 1}
                </span>
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() =>
                    setTargets((current) => current.filter((row) => row.key !== target.key))
                  }
                  disabled={form.pending}
                >
                  {t('Remove')}
                </Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">
                    {t('Repair class')}
                  </span>
                  <select
                    value={target.repairClass}
                    onChange={(event) =>
                      setTargets((current) =>
                        current.map((row) =>
                          row.key === target.key
                            ? { ...row, repairClass: event.target.value }
                            : row,
                        ),
                      )
                    }
                    className="h-12 w-full rounded border bg-inset px-3 font-action text-sm text-heading outline-none focus:border-salis-blue"
                  >
                    {REPAIR_CLASS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-action text-xs font-medium text-heading">
                    {t('Maximum downtime (hours)')}
                  </span>
                  <Input
                    value={target.maxDowntimeHours}
                    dir="ltr"
                    inputMode="numeric"
                    onChange={(event) =>
                      setTargets((current) =>
                        current.map((row) =>
                          row.key === target.key
                            ? { ...row, maxDowntimeHours: event.target.value }
                            : row,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Propose a revision')}
        </button>
      </Form>
    </Modal>
  )
}
