import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { BillingPaymentCreate, InsuranceJobClaimView } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { insuranceFlowApi } from '@/data/repository'
import { useSession } from '@/providers/SessionProvider'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useErrorText } from '@/screens/parts/partsFlowBits'

type Method = BillingPaymentCreate['method']
const METHODS: readonly { id: Method; label: string }[] = [
  { id: 'Cash', label: 'Cash' },
  { id: 'Mada', label: 'mada' },
  { id: 'Visa', label: 'Visa' },
  { id: 'Mastercard', label: 'Mastercard' },
  { id: 'Bank transfer', label: 'Bank transfer' },
]

/** The desk takes the policyholder's deductible (payments:create). The amount
 *  is the claim's, shown from the server and never typed; the server raises
 *  the payment and answers with the claim, whose repair gate then reads paid.
 *  Not shown to a role without `payments:c`, nor once the gate reads paid. */
export function DeductibleDesk({ jobId, view, queryKey }: { jobId: string; view: InsuranceJobClaimView; queryKey: readonly string[] }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const [method, setMethod] = useState<Method>('Cash')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<unknown>(null)
  const collect = useMutation({
    mutationFn: () =>
      insuranceFlowApi!.collectDeductible(jobId, { method, ...(reference.trim() ? { reference: reference.trim() } : {}) }),
    onSuccess: (next) => {
      setError(null)
      client.setQueryData(queryKey, next)
      toast.show({ title: t('Deductible collected') })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey })
    },
  })

  const claim = view.claim
  const paid = view.repairChecks.find((check) => check.key === 'deductible_paid')?.ok === true
  if (!claim || claim.deductibleHalalas <= 0 || paid || !can('payments', 'c')) return null

  return (
    <Card padded className="flex flex-col gap-3" data-testid="deductible-desk">
      <h2 className="m-0"><BiLabel label="Collect deductible" size="lg" /></h2>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{t('Deductible (incl. VAT 15%)')}</span>
        <Money halalas={claim.deductibleHalalas} className="text-base font-bold text-heading" />
      </div>
      <label className="flex flex-col gap-1">
        <BiLabel label="Payment method" size="sm" />
        <Select value={method} onChange={(e) => setMethod(e.target.value as Method)}>
          {METHODS.map((option) => (
            <option key={option.id} value={option.id}>{t(option.label)}</option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1">
        <BiLabel label="Receipt reference (optional)" size="sm" />
        <Input dir="ltr" className="font-mono" maxLength={64} value={reference} onChange={(e) => setReference(e.target.value)} />
      </label>
      {error ? (
        <div data-testid="deductible-desk-error">
          <Alert variant="warning" title={t('The deductible was not collected')}>{errorText(error)}</Alert>
        </div>
      ) : null}
      <Button icon="Banknote" loading={collect.isPending} onClick={() => collect.mutate()}>
        <BiLabel label="Collect deductible" size="sm" inline className="[&>span]:text-inherit" />
      </Button>
    </Card>
  )
}
